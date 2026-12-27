"use server"

import { sdk } from "@lib/config"
import { isManual, isStripeLike } from "@lib/constants"
import medusaError from "@lib/util/medusa-error"
import { NEWSLETTER_OPT_IN_KEY } from "@lib/util/newsletter"
import {
  pickupShowMetadata,
  type PickupShow,
} from "@lib/util/pickup-at-show"
import { DEFAULT_COUNTRY_CODE } from "@lib/util/site"
import { HttpTypes } from "@medusajs/types"
import { listCartPaymentMethods } from "./payment"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import { cache } from "react"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getLocale } from "./locale-actions"
import { getDefaultRegion, getRegion } from "./regions"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
const STORE_CART_FIELDS =
  "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, metadata, +items.total, +items.original_total, +item_total, +item_subtotal, +item_tax_total, +shipping_total, +tax_total, +discount_total, +total, *promotions, *shipping_address, *billing_address, email, currency_code, customer_id, *shipping_methods, +shipping_methods.name, +shipping_methods.amount, +shipping_methods.total, +shipping_methods.is_tax_inclusive, +shipping_methods.shipping_option_id, *payment_collection.payment_sessions"

const CHECKOUT_CART_FIELDS =
  "id,email,metadata,currency_code,customer_id,region_id,*region,*region.countries,*items,*items.variant,*items.variant.product,*items.thumbnail,+items.total,+items.original_total,+item_total,+item_subtotal,+item_tax_total,+shipping_total,+tax_total,+discount_total,+total,*promotions,*shipping_address,*billing_address,*shipping_methods,+shipping_methods.name,+shipping_methods.amount,+shipping_methods.total,+shipping_methods.is_tax_inclusive,+shipping_methods.shipping_option_id,*payment_collection,*payment_collection.payment_sessions"

const retrieveCartCached = cache(async (cartId?: string, fields?: string) => {
  const id = cartId || (await getCartId())
  fields ??= STORE_CART_FIELDS

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      next,
      // Cart contents change on every add, so a cached read would hide the
      // item that was just added and keep the mini cart from opening.
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
})

export async function retrieveCart(cartId?: string, fields?: string) {
  return retrieveCartCached(cartId, fields)
}

const HEADER_CART_FIELDS =
  "id,customer_id,currency_code,item_total,*items,*items.variant,items.thumbnail,items.product_handle,items.title,items.quantity,items.created_at,+items.total,+items.original_total"

export async function retrieveHeaderCart() {
  return retrieveCartCached(undefined, HEADER_CART_FIELDS)
}

const markCartCachesStale = async (includeFulfillment = false) => {
  const cartCacheTag = await getCacheTag("carts")
  if (cartCacheTag) {
    revalidateTag(cartCacheTag, "max")
  }

  if (!includeFulfillment) {
    return
  }

  const fulfillmentCacheTag = await getCacheTag("fulfillment")
  if (fulfillmentCacheTag) {
    revalidateTag(fulfillmentCacheTag, "max")
  }
}

const retrieveUiCart = async (cartId?: string) => {
  const id = cartId || (await getCartId())

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields: STORE_CART_FIELDS,
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode = DEFAULT_COUNTRY_CODE) {
  const region = (await getRegion(countryCode)) ?? (await getDefaultRegion())

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)
    await markCartCachesStale()
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    await markCartCachesStale()
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })

      return cart
    })
    .catch(medusaError)
}

export async function setPickupShow(show: PickupShow | null) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const cart = await retrieveCart(cartId, "id,metadata")
  if (!cart) {
    throw new Error("Could not load the cart when saving the pickup show")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(
      cartId,
      {
        metadata: {
          ...(cart.metadata ?? {}),
          ...pickupShowMetadata(show),
        },
      },
      { fields: CHECKOUT_CART_FIELDS },
      headers
    )
    .then(async ({ cart: updatedCart }: { cart: HttpTypes.StoreCart }) => {
      await markCartCachesStale()
      return updatedCart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode = DEFAULT_COUNTRY_CODE,
}: {
  variantId: string
  quantity: number
  countryCode?: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const addItem = async (cartId: string) => {
    const { cart: updatedCart } = await sdk.store.cart.createLineItem(
      cartId,
      {
        variant_id: variantId,
        quantity,
      },
      { fields: HEADER_CART_FIELDS },
      headers
    )
    await markCartCachesStale(true)
    return updatedCart
  }

  const existingCartId = await getCartId()

  if (existingCartId) {
    try {
      return await addItem(existingCartId)
    } catch {
      // The stored cart may be completed or belong to another region.
    }
  }

  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  const locale = await getLocale()
  const { cart } = await sdk.store.cart.create(
    { region_id: region.id, locale: locale || undefined },
    {},
    headers
  )
  await setCartId(cart.id)

  return addItem(cart.id).catch(medusaError)
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .updateLineItem(
      cartId,
      lineId,
      { quantity },
      { fields: STORE_CART_FIELDS },
      headers
    )
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await markCartCachesStale(true)
      return cart
    })
    .catch(medusaError)
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .deleteLineItem(
      cartId,
      lineId,
      { fields: STORE_CART_FIELDS },
      headers
    )
    .then(async ({ parent: cart }) => {
      await markCartCachesStale(true)
      if (!cart) {
        throw new Error("Could not refresh the cart after removing an item")
      }
      return cart
    })
    .catch(medusaError)
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(
      cartId,
      { option_id: shippingMethodId },
      { fields: CHECKOUT_CART_FIELDS },
      headers
    )
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await markCartCachesStale()
      return ensureCheckoutPaymentSession(cart)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async () => {
      await markCartCachesStale()
      const updatedCart = await retrieveUiCart(cart.id)

      if (!updatedCart) {
        throw new Error("Could not refresh the cart after starting payment")
      }

      return updatedCart
    })
    .catch(medusaError)
}

const hasPendingStripeSession = (cart: HttpTypes.StoreCart) => {
  return Boolean(
    cart.payment_collection?.payment_sessions?.some(
      (session) =>
        session.status === "pending" && isStripeLike(session.provider_id)
    )
  )
}

const canStartCheckoutPayment = (cart: HttpTypes.StoreCart) => {
  return Boolean(
    cart.email &&
      cart.shipping_address?.address_1 &&
      (cart.shipping_methods?.length ?? 0) > 0
  )
}

export async function ensureCheckoutPaymentSession(
  cart: HttpTypes.StoreCart
) {
  if (!canStartCheckoutPayment(cart) || hasPendingStripeSession(cart)) {
    return cart
  }

  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? "")
  const availableMethods = (paymentMethods ?? []).filter(
    (method) => !isManual(method.id)
  )
  const onlyStripe =
    availableMethods.length === 1 && isStripeLike(availableMethods[0].id)
      ? availableMethods[0].id
      : null

  if (!onlyStripe) {
    return cart
  }

  try {
    return await initiatePaymentSession(cart, {
      provider_id: onlyStripe,
    })
  } catch {
    return cart
  }
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, { fields: STORE_CART_FIELDS }, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      await markCartCachesStale(true)
      return cart
    })
    .catch(medusaError)
}

export async function applyGiftCard(_code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(_code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  _codeToRemove: string,
  _giftCards: unknown[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  try {
    await applyPromotions([code])
  } catch (e) {
    return e instanceof Error ? e.message : "Could not apply the promotion"
  }
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const cart = await retrieveCart(cartId, "id,metadata,region_id")
    if (!cart) {
      throw new Error("Could not load the cart when setting addresses")
    }

    const shippingCountry = String(
      formData.get("shipping_address.country_code") ?? ""
    ).toLowerCase()
    const region = await getRegion(shippingCountry)
    if (!region) {
      throw new Error("This store does not ship to the selected country")
    }

    const data = {
      region_id: region.id,
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: formData.get("email"),
      metadata: {
        ...(cart.metadata ?? {}),
        [NEWSLETTER_OPT_IN_KEY]: formData.get("newsletter_opt_in") === "on",
      },
    } as HttpTypes.StoreUpdateCart

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data)
  } catch (e) {
    return e instanceof Error ? e.message : "Could not save the addresses"
  }

  redirect("/checkout?step=delivery")
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag, { expire: 0 })

    removeCartId()
    redirect(`/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag, { expire: 0 })

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag, { expire: 0 })

  redirect(currentPath || "/")
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "no-store",
  })
}

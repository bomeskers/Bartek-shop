"use server"

import { sdk } from "@lib/config"
import { getCheckoutSession } from "@lib/util/checkout-session"
import medusaError from "@lib/util/medusa-error"
import { NEWSLETTER_OPT_IN_KEY } from "@lib/util/newsletter"
import {
  PICKUP_SHOW_METADATA_KEYS,
  pickupShowFromShow,
  type PickupShow,
} from "@lib/util/pickup-at-show"
import { DEFAULT_COUNTRY_CODE } from "@lib/util/site"
import { HEADER_CART_FIELDS, isUnavailableCart } from "@lib/util/server-cart"
import { HttpTypes } from "@medusajs/types"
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
import { listCartShippingMethods } from "./fulfillment"
import { listCartPaymentMethods } from "./payment"
import { getDefaultRegion, getRegion } from "./regions"
import { listShows } from "./shows"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
const STORE_CART_FIELDS =
  "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, *items.adjustments, metadata, +items.total, +items.original_total, +item_total, +item_subtotal, +item_tax_total, +shipping_total, +tax_total, +discount_total, +total, *promotions, promotions.application_method.value, promotions.application_method.type, promotions.application_method.currency_code, *shipping_address, *billing_address, email, currency_code, customer_id, *shipping_methods, +shipping_methods.name, +shipping_methods.amount, +shipping_methods.total, +shipping_methods.is_tax_inclusive, +shipping_methods.shipping_option_id, *payment_collection.payment_sessions"

const CHECKOUT_CART_FIELDS =
  "id,email,metadata,currency_code,customer_id,region_id,*region,*region.countries,*items,*items.variant,*items.variant.product,*items.thumbnail,*items.adjustments,+items.total,+items.original_total,+item_total,+item_subtotal,+item_tax_total,+shipping_total,+tax_total,+discount_total,+total,*promotions,promotions.application_method.value,promotions.application_method.type,promotions.application_method.currency_code,*shipping_address,*billing_address,*shipping_methods,+shipping_methods.name,+shipping_methods.amount,+shipping_methods.total,+shipping_methods.is_tax_inclusive,+shipping_methods.shipping_option_id,*payment_collection,*payment_collection.payment_sessions"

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

export async function retrieveHeaderCart() {
  const cart = await retrieveCartCached(undefined, HEADER_CART_FIELDS)
  return cart?.completed_at ? null : cart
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

export async function setPickupShow(
  option: string | PickupShow,
  showId?: string | null
) {
  const cartId = await getCartId()
  if (!cartId) throw new Error("Missing cart for delivery")

  // Older checkout tabs send a show and expect the updated cart back.
  if (typeof option !== "string") {
    const cart = await retrieveUiCart(cartId)
    const methodId = cart?.shipping_methods?.at(-1)?.shipping_option_id
    if (!cart || !methodId || !option?.id)
      throw new Error("Invalid pickup selection")
    const metadata = await savePickupShow(cartId, methodId, option.id)
    return { ...cart, metadata: { ...cart.metadata, ...metadata } }
  }

  return savePickupShow(cartId, option, showId ?? null)
}

async function savePickupShow(
  cartId: string,
  shippingOptionId: string,
  showId: string | null
) {
  const show = showId
    ? (await listShows()).upcoming.find(({ id }) => id === showId)
    : null
  if (showId && !show) throw new Error("Show no longer available")

  const { metadata } = await sdk.client.fetch<{
    metadata: Record<string, string>
  }>(`/store/carts/${cartId}/pickup-show`, {
    method: "POST",
    body: {
      shipping_option_id: shippingOptionId,
      show: show ? pickupShowFromShow(show) : null,
    },
    headers: await getAuthHeaders(),
  })
  await markCartCachesStale()
  return metadata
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
    } catch (error) {
      if (!isUnavailableCart(error, existingCartId)) throw error
    }
  }

  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  const locale = await getLocale()
  const { cart } = await sdk.store.cart.create(
    {
      region_id: region.id,
      locale: locale || undefined,
      items: [{ variant_id: variantId, quantity }],
    },
    { fields: HEADER_CART_FIELDS },
    headers
  )
  await setCartId(cart.id)
  await markCartCachesStale(true)
  return cart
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
    .deleteLineItem(cartId, lineId, { fields: STORE_CART_FIELDS }, headers)
    .then(async ({ parent: cart }) => {
      await markCartCachesStale(true)
      if (!cart) {
        throw new Error("Could not refresh the cart after removing an item")
      }
      return cart
    })
    .catch(medusaError)
}

export async function setShippingMethod(
  selection: string | { shippingMethodId: string; pickup: boolean }
) {
  // An already-open checkout can still call this action with the old payload.
  const shippingMethodId =
    typeof selection === "string" ? selection : selection?.shippingMethodId
  if (typeof shippingMethodId !== "string" || !shippingMethodId.trim()) {
    throw new Error("Invalid delivery method. Please select a delivery option.")
  }

  const cartId = await getCartId()
  if (!cartId) throw new Error("Missing cart for delivery")

  return sdk.store.cart
    .addShippingMethod(
      cartId,
      { option_id: shippingMethodId },
      { fields: CHECKOUT_CART_FIELDS },
      await getAuthHeaders()
    )
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      if (
        typeof selection !== "string" &&
        !selection.pickup &&
        PICKUP_SHOW_METADATA_KEYS.some((key) => cart.metadata?.[key])
      ) {
        const metadata = await savePickupShow(cartId, shippingMethodId, null)
        return { ...cart, metadata: { ...cart.metadata, ...metadata } }
      }
      await markCartCachesStale()
      return cart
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
    .then(async ({ payment_collection }) => {
      await markCartCachesStale()
      const result = { ...cart, payment_collection }
      if (getCheckoutSession(result, data.provider_id)) {
        return result
      }

      const updatedCart = await retrieveUiCart(cart.id)
      if (!updatedCart || !getCheckoutSession(updatedCart, data.provider_id)) {
        throw new Error("Could not confirm the payment session")
      }
      return updatedCart
    })
    .catch(medusaError)
}

const normalizePromoCode = (code: string) => code.trim()

const cartHasPromoCode = (cart: HttpTypes.StoreCart, code: string) => {
  if (cart.promotions?.some((promotion) => promotion.code === code)) {
    return true
  }

  return Boolean(
    cart.items?.some((item) =>
      item.adjustments?.some((adjustment) => adjustment.code === code)
    )
  )
}

const assertPromoCodesApplied = (cart: HttpTypes.StoreCart, codes: string[]) => {
  const missing = codes.filter((code) => !cartHasPromoCode(cart, code))
  if (!missing.length) {
    return
  }

  throw new Error(
    `Promotion code ${missing[0]} could not be applied. Check that it is active and applies to the items in your cart.`
  )
}

const promotionActionError = (error: unknown, fallback: string) => {
  const raw =
    error instanceof Error && error.message ? error.message : fallback
  const message = raw
    .replace(/^Error setting up the request:\s*/i, "")
    .replace(/^No response received:\s*/i, "")
    .trim()

  if (
    !message ||
    /minified react error #441/i.test(message) ||
    /server components render/i.test(message)
  ) {
    return fallback
  }

  if (/customer_id.+budget/i.test(message)) {
    return "Enter your email address before applying this promotion code."
  }

  return /[.!?]$/.test(message) ? message : `${message}.`
}

export async function applyPromotions(
  codes: string[]
): Promise<HttpTypes.StoreCart | string> {
  try {
    const cartId = await getCartId()

    if (!cartId) {
      throw new Error("No existing cart found.")
    }

    const promoCodes = [...new Set(codes.map(normalizePromoCode).filter(Boolean))]
    if (!promoCodes.length) {
      throw new Error("Enter a promotion code.")
    }

    const headers = {
      ...(await getAuthHeaders()),
    }

    const { cart } = await sdk.store.cart
      .addPromotions(
        cartId,
        { promo_codes: promoCodes },
        { fields: STORE_CART_FIELDS },
        headers
      )
      .catch(medusaError)

    assertPromoCodesApplied(cart, promoCodes)
    await markCartCachesStale(true)
    return cart
  } catch (error) {
    return promotionActionError(
      error,
      "The promotion code could not be applied."
    )
  }
}

export async function removePromotions(
  codes: string[]
): Promise<HttpTypes.StoreCart | string> {
  try {
    const cartId = await getCartId()

    if (!cartId) {
      throw new Error("No existing cart found.")
    }

    const promoCodes = [...new Set(codes.map(normalizePromoCode).filter(Boolean))]
    if (!promoCodes.length) {
      throw new Error("Missing promotion code.")
    }

    const headers = {
      ...(await getAuthHeaders()),
    }

    const { cart } = await sdk.store.cart
      .removePromotions(
        cartId,
        { promo_codes: promoCodes },
        { fields: STORE_CART_FIELDS },
        headers
      )
      .catch(medusaError)

    await markCartCachesStale(true)
    return cart
  } catch (error) {
    return promotionActionError(
      error,
      "The promotion code could not be removed."
    )
  }
}

const checkoutCartResult = async (
  cart: HttpTypes.StoreCart,
  providerId?: string
) => {
  let next = cart

  if (providerId && !getCheckoutSession(next, providerId)) {
    try {
      next = await initiatePaymentSession(next, { provider_id: providerId })
    } catch {
      next = cart
    }
  }

  return {
    cart: next,
    shippingMethods: next.shipping_address?.country_code
      ? await listCartShippingMethods(next.id)
      : [],
  }
}

export async function applyCheckoutPromotions(codes: string[]) {
  try {
    const previous = await retrieveCart(undefined, CHECKOUT_CART_FIELDS)
    const providerId = previous
      ? getCheckoutSession(previous)?.provider_id
      : undefined
    const cart = await applyPromotions(codes)
    if (typeof cart === "string") {
      return cart
    }

    return checkoutCartResult(cart, providerId)
  } catch (error) {
    return promotionActionError(
      error,
      "The promotion code could not be applied."
    )
  }
}

export async function removeCheckoutPromotions(codes: string[]) {
  try {
    const previous = await retrieveCart(undefined, CHECKOUT_CART_FIELDS)
    const providerId = previous
      ? getCheckoutSession(previous)?.provider_id
      : undefined
    const cart = await removePromotions(codes)
    if (typeof cart === "string") {
      return cart
    }

    return checkoutCartResult(cart, providerId)
  } catch (error) {
    return promotionActionError(
      error,
      "The promotion code could not be removed."
    )
  }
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
  const result = await applyPromotions([code])
  if (typeof result === "string") {
    return result
  }
}

export async function setAddresses(formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = await getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const shippingCountry = String(
      formData.get("shipping_address.country_code") ?? ""
    ).toLowerCase()
    const [cart, region] = await Promise.all([
      retrieveCart(cartId, "id,metadata,region_id"),
      getRegion(shippingCountry),
    ])
    if (!cart) {
      throw new Error("Could not load the cart when setting addresses")
    }
    if (!region) {
      throw new Error("This store does not ship to the selected country")
    }

    const address = (prefix: "shipping_address" | "billing_address") => {
      const field = (name: string) => {
        const value = formData.get(`${prefix}.${name}`)
        return typeof value === "string" ? value : null
      }
      return {
        first_name: field("first_name"),
        last_name: field("last_name"),
        address_1: field("address_1"),
        address_2: "",
        company: field("company"),
        postal_code: field("postal_code"),
        city: field("city"),
        country_code: field("country_code"),
        province: field("province"),
        phone: field("phone"),
      }
    }
    const shippingAddress = address("shipping_address")
    const data: HttpTypes.StoreUpdateCart = {
      region_id: region.id,
      shipping_address: shippingAddress,
      billing_address:
        formData.get("same_as_billing") === "on"
          ? shippingAddress
          : address("billing_address"),
      email: String(formData.get("email") ?? ""),
      metadata: {
        ...(cart.metadata ?? {}),
        [NEWSLETTER_OPT_IN_KEY]: formData.get("newsletter_opt_in") === "on",
      },
    }
    const [{ cart: updated }, paymentMethods] = await Promise.all([
      sdk.store.cart.update(
        cartId,
        data,
        { fields: CHECKOUT_CART_FIELDS },
        await getAuthHeaders()
      ),
      cart.region_id !== region.id
        ? listCartPaymentMethods(region.id)
        : undefined,
    ])
    await markCartCachesStale(true)
    return {
      cart: updated,
      shippingMethods: await listCartShippingMethods(updated.id),
      paymentMethods,
    }
  } catch (e) {
    return e instanceof Error ? e.message : "Could not save the addresses"
  }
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

    await removeCartId()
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

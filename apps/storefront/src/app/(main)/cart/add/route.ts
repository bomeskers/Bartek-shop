import { sdk } from "@lib/config"
import { getCartId } from "@lib/data/cookies"
import { getDefaultRegion } from "@lib/data/regions"
import { HttpTypes } from "@medusajs/types"
import {
  activateCart,
  HEADER_CART_FIELDS,
  isUnavailableCart,
  MAX_LINE_ITEM_QUANTITY,
} from "@lib/util/server-cart"
import { FetchError } from "@medusajs/js-sdk"
import { getRequestOrigin } from "@lib/util/site"
import { isEqual } from "lodash"
import { NextRequest, NextResponse } from "next/server"

const resolveVariantId = async (form: FormData) => {
  const productId = form.get("product_id")?.toString()
  const selectedOptions: Record<string, string> = {}
  form.forEach((value, key) => {
    const match = key.match(/^options\[(.+)\]$/)
    if (match) {
      selectedOptions[match[1]] = value.toString()
    }
  })

  if (!productId || Object.keys(selectedOptions).length === 0) {
    return form.get("variant_id")?.toString() || undefined
  }

  const region = await getDefaultRegion()
  if (!region) return
  const { product } = await sdk.store.product.retrieve(productId, {
    region_id: region.id,
    fields: "id,*variants,*variants.options",
  })

  return product.variants?.find((variant: HttpTypes.StoreProductVariant) =>
    isEqual(
      Object.fromEntries(
        (variant.options ?? []).map((o) => [o.option_id, o.value])
      ),
      selectedOptions
    )
  )?.id
}

const addLineItem = async (
  cartId: string | undefined,
  variantId: string,
  quantity: number
) => {
  if (!cartId) {
    const region = await getDefaultRegion()
    if (!region) throw new Error("Unknown country code")
    const { cart } = await sdk.store.cart.create(
      {
        region_id: region.id,
        items: [{ variant_id: variantId, quantity }],
      },
      { fields: HEADER_CART_FIELDS }
    )
    return cart
  }

  const { cart } = await sdk.store.cart.createLineItem(
    cartId,
    { variant_id: variantId, quantity },
    { fields: HEADER_CART_FIELDS }
  )
  return cart
}

const wantsJson = (request: NextRequest) =>
  request.headers.get("accept")?.includes("application/json") ?? false

const errorResponse = (
  request: NextRequest,
  message: string,
  status: number
) => {
  if (wantsJson(request)) {
    return NextResponse.json({ message }, { status })
  }

  return new NextResponse(message, { status })
}

/** No-JavaScript add-to-cart posts here and redirects. JS posts with Accept: application/json. */
export async function POST(request: NextRequest) {
  const [form, existingCartId] = await Promise.all([
    request.formData(),
    getCartId(),
  ])
  const quantity = Math.min(
    Math.max(parseInt(form.get("quantity")?.toString() ?? "1", 10) || 1, 1),
    MAX_LINE_ITEM_QUANTITY
  )

  let variantId: string | undefined
  try {
    variantId = await resolveVariantId(form)
  } catch {
    return errorResponse(request, "Product not found", 404)
  }
  if (!variantId) {
    return errorResponse(request, "Select a valid product variant", 400)
  }

  let cart: HttpTypes.StoreCart
  try {
    try {
      cart = await addLineItem(existingCartId, variantId, quantity)
    } catch (error) {
      if (!existingCartId || !isUnavailableCart(error, existingCartId))
        throw error
      cart = await addLineItem(undefined, variantId, quantity)
    }
  } catch (error) {
    const rejected = error instanceof FetchError && (error.status ?? 500) < 500
    return errorResponse(
      request,
      rejected
        ? "Could not add this item. Check availability and try again."
        : "Could not confirm the addition. Check your cart before retrying.",
      rejected ? 400 : 502
    )
  }

  await activateCart(cart.id)

  if (wantsJson(request)) {
    return NextResponse.json({ cart })
  }

  return NextResponse.redirect(`${getRequestOrigin(request)}/cart`, 303)
}

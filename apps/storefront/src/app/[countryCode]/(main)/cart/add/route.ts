import { sdk } from "@lib/config"
import { retrieveCart } from "@lib/data/cart"
import { getCartId } from "@lib/data/cookies"
import { getRegion } from "@lib/data/regions"
import { HttpTypes } from "@medusajs/types"
import { activateCart, MAX_LINE_ITEM_QUANTITY } from "@lib/util/server-cart"
import { getRequestOrigin } from "@lib/util/site"
import { isEqual } from "lodash"
import { NextRequest, NextResponse } from "next/server"

const resolveVariantId = async (form: FormData, regionId: string) => {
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

  const { product } = await sdk.store.product.retrieve(productId, {
    region_id: regionId,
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
  regionId: string,
  variantId: string,
  quantity: number
) => {
  const id =
    cartId ?? (await sdk.store.cart.create({ region_id: regionId })).cart.id
  await sdk.store.cart.createLineItem(id, { variant_id: variantId, quantity })
  return id
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Could not add item to cart"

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
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ countryCode: string }> }
) {
  const { countryCode } = await params
  const region = await getRegion(countryCode)
  if (!region) {
    return errorResponse(request, "Unknown country code", 404)
  }

  const form = await request.formData()
  const quantity = Math.min(
    Math.max(parseInt(form.get("quantity")?.toString() ?? "1", 10) || 1, 1),
    MAX_LINE_ITEM_QUANTITY
  )

  let variantId: string | undefined
  try {
    variantId = await resolveVariantId(form, region.id)
  } catch {
    return errorResponse(request, "Product not found", 404)
  }
  if (!variantId) {
    return errorResponse(request, "Select a valid product variant", 400)
  }

  const existingCartId = await getCartId()
  let cartId: string
  try {
    cartId = await addLineItem(existingCartId, region.id, variantId, quantity)
  } catch (error) {
    if (!existingCartId) {
      return errorResponse(request, errorMessage(error), 400)
    }
    // The stored cart may be completed or belong to another region.
    try {
      cartId = await addLineItem(undefined, region.id, variantId, quantity)
    } catch (retryError) {
      return errorResponse(request, errorMessage(retryError), 400)
    }
  }

  await activateCart(cartId)

  if (wantsJson(request)) {
    const cart = await retrieveCart(cartId)
    return NextResponse.json({ cart })
  }

  return NextResponse.redirect(
    `${getRequestOrigin(request)}/${countryCode}/cart`,
    303
  )
}

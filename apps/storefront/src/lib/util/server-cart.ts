import "server-only"
import { sdk } from "@lib/config"
import { getCacheTag, setCartId } from "@lib/data/cookies"
import { listRegions } from "@lib/data/regions"
import { FetchError } from "@medusajs/js-sdk"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { getDefaultCountryCode } from "./site"

export const MAX_LINE_ITEM_QUANTITY = 100

export const HEADER_CART_FIELDS =
  "id,completed_at,currency_code,item_total,items.id,items.variant_id,items.variant_title,items.thumbnail,items.product_handle,items.title,items.unit_price,items.quantity,items.created_at,items.total,items.original_total"

// Only retry when Medusa explicitly rejected the cart itself. A network
// failure may have happened after the item was already written.
export const isUnavailableCart = (error: unknown, cartId: string) =>
  error instanceof FetchError &&
  ((error.status === 404 && error.message === `Cart id not found: ${cartId}`) ||
    (error.status === 400 &&
      error.message === `Cart ${cartId} is already completed.`))

/** Stores the cart in the shopper's cookie and clears cached cart reads. */
export const activateCart = async (cartId: string) => {
  await setCartId(cartId)
  const cartCacheTag = await getCacheTag("carts")
  if (cartCacheTag) {
    revalidateTag(cartCacheTag, { expire: 0 })
  }
}

/**
 * Resolves the region from an explicit country code, falling back to the
 * store's default country only when none was requested.
 */
export const resolveRegion = async (
  countryCode?: string
): Promise<{ countryCode: string; region: HttpTypes.StoreRegion } | null> => {
  const regions = await listRegions()
  const code = countryCode?.toLowerCase() || getDefaultCountryCode(regions)
  const region = regions.find((r) => r.countries?.some((c) => c.iso_2 === code))
  return code && region ? { countryCode: code, region } : null
}

export const createCartWithItems = async (
  regionId: string,
  items: { variant_id: string; quantity: number }[]
) => {
  const { cart } = await sdk.store.cart.create({
    region_id: regionId,
    items,
  })
  return cart.id
}

/** Returns the requested variant IDs that don't exist in the store's sales channel. */
export const findMissingVariantIds = async (variantIds: string[]) => {
  const { variants } = await sdk.client.fetch<{
    variants: { id: string }[]
  }>("/store/product-variants", {
    query: { id: variantIds, fields: "id", limit: variantIds.length },
  })
  const found = new Set(variants.map((variant) => variant.id))
  return variantIds.filter((id) => !found.has(id))
}

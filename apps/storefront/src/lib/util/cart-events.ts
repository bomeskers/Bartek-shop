import { HttpTypes } from "@medusajs/types"

export const CART_UPDATED_EVENT = "medusa:cart-updated"

export type OptimisticCartItem = {
  variantId: string
  title: string
  handle?: string | null
  thumbnail?: string | null
  variantTitle?: string | null
  quantity: number
  unitPrice: number
  currencyCode: string
}

export type CartUpdatedDetail = {
  openDropdown?: boolean
  cart?: HttpTypes.StoreCart | null
  optimisticItem?: OptimisticCartItem
  revert?: boolean
  pending?: boolean
}

/** Lets client-loaded cart UI refresh after a mutation on statically rendered pages. */
export const notifyCartUpdated = (detail?: CartUpdatedDetail) => {
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail }))
}

export const applyOptimisticCartItem = (
  cart: HttpTypes.StoreCart | null | undefined,
  item: OptimisticCartItem
): HttpTypes.StoreCart => {
  const items = [...(cart?.items ?? [])]
  const existingIndex = items.findIndex(
    (line) => line.variant_id === item.variantId
  )
  const lineTotal = item.unitPrice * item.quantity

  if (existingIndex >= 0) {
    const existing = items[existingIndex]
    const quantity = existing.quantity + item.quantity
    items[existingIndex] = {
      ...existing,
      quantity,
      total: (existing.total ?? existing.unit_price * existing.quantity) + lineTotal,
      original_total:
        (existing.original_total ?? existing.unit_price * existing.quantity) +
        lineTotal,
    }
  } else {
    items.unshift({
      id: `optimistic-${item.variantId}`,
      title: item.title,
      quantity: item.quantity,
      thumbnail: item.thumbnail,
      product_handle: item.handle,
      variant_id: item.variantId,
      unit_price: item.unitPrice,
      total: lineTotal,
      original_total: lineTotal,
      created_at: new Date().toISOString(),
      variant: item.variantTitle
        ? ({ title: item.variantTitle } as HttpTypes.StoreProductVariant)
        : undefined,
    } as unknown as HttpTypes.StoreCartLineItem)
  }

  return {
    ...(cart ?? {}),
    currency_code: cart?.currency_code ?? item.currencyCode,
    items,
    item_total: (cart?.item_total ?? 0) + lineTotal,
  } as HttpTypes.StoreCart
}

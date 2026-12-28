type CartRefreshContext = {
  promotions?: unknown[] | null
  shipping_address?: { country_code?: string | null } | null
  shipping_methods?: unknown[] | null
  payment_collection?: unknown
  items?: ({ tax_lines?: unknown[] | null } | null)[] | null
}

// Decide from the locked cart. Medusa needs a destination for new taxes,
// but existing tax lines may still need to be cleared after an address change.
export function cartRefreshMode(cart: CartRefreshContext, automatic: boolean) {
  if (automatic || cart.promotions?.length) return "promotions"
  if (cart.shipping_methods?.length || cart.payment_collection) return "checkout"
  if (
    cart.shipping_address?.country_code ||
    cart.items?.some((item) => item?.tax_lines?.length)
  ) {
    return "tax"
  }
  return "none"
}

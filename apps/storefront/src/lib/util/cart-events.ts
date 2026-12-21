import { HttpTypes } from "@medusajs/types"

export const CART_UPDATED_EVENT = "medusa:cart-updated"

export type CartUpdatedDetail = {
  openDropdown?: boolean
  cart?: HttpTypes.StoreCart | null
}

/** Lets client-loaded cart UI refresh after a mutation on statically rendered pages. */
export const notifyCartUpdated = (detail?: CartUpdatedDetail) => {
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail }))
}

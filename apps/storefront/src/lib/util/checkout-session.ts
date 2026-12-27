import { isAdyen, isStripeLike } from "@lib/constants"
import type { HttpTypes } from "@medusajs/types"

export function getCheckoutSession(
  cart: HttpTypes.StoreCart,
  providerId?: string
) {
  return cart.payment_collection?.payment_sessions?.find((session) => {
    if (
      session.status !== "pending" ||
      (providerId && session.provider_id !== providerId) ||
      session.amount !== cart.total ||
      session.currency_code !== cart.currency_code
    ) {
      return false
    }
    if (isStripeLike(session.provider_id)) {
      return Boolean(session.data?.client_secret)
    }
    if (isAdyen(session.provider_id)) {
      return Boolean(
        session.data?.payment_methods &&
          session.data.currency &&
          session.data.amount != null
      )
    }
    return true
  })
}

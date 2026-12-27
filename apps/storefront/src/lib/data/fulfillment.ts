"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCartId } from "./cookies"

export const listCartShippingMethods = async (cartId: string) => {
  // Keep options in the checkout, not a persistent cache keyed only by cart ID:
  // an address or promotion change can change eligibility for the same cart.
  return sdk.store.fulfillment
    .listCartOptions(
      {
        cart_id: cartId,
        fields: "+type,+type.code,+type.label,+data,+amount",
      },
      await getAuthHeaders()
    )
    .then(({ shipping_options }) => shipping_options)
    .catch(() => {
      return null
    })
}

export const calculateShippingPrices = async (
  optionIds: string[]
): Promise<Record<string, number>> => {
  const [cartId, headers] = await Promise.all([getCartId(), getAuthHeaders()])
  if (!cartId) {
    throw new Error("Missing cart for delivery prices")
  }

  const prices: Record<string, number> = {}
  // Client-dispatched actions are sequential. Run independent quotes together
  // here and keep a failed carrier from hiding the other prices.
  const ids = [...new Set(optionIds)]
  for (let i = 0; i < ids.length; i += 6) {
    await Promise.allSettled(
      ids.slice(i, i + 6).map(async (id) => {
        const { shipping_option } = await sdk.store.fulfillment.calculate(
          id,
          { cart_id: cartId },
          {},
          headers
        )
        const amount = shipping_option.amount
        if (typeof amount === "number" && Number.isFinite(amount)) {
          prices[id] = amount
        }
      })
    )
  }
  return prices
}

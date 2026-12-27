import { MedusaError } from "@medusajs/framework/utils"
import type { StorePickupShow } from "../api/store/carts/[id]/pickup-show/validators"
import { PICKUP_AT_SHOW_NAME } from "./pickup-at-show"
import { isPickupAtShowOption } from "./product-shipping"

export type PickupInput = StorePickupShow & {
  cart_id: string
  customer_id?: string
  sales_channel_ids: string[]
}

type PickupCart = {
  id: string
  completed_at?: string | Date | null
  sales_channel_id?: string | null
  customer_id?: string | null
  customer?: { has_account?: boolean } | null
  metadata?: Record<string, unknown> | null
  shipping_methods?:
    | ({
        name?: string | null
        shipping_option_id?: string | null
        shipping_option?: { data?: Record<string, unknown> | null } | null
      } | null)[]
    | null
}

export function preparePickupUpdate(
  cart: PickupCart | undefined,
  input: PickupInput
) {
  if (
    !cart ||
    cart.id !== input.cart_id ||
    cart.completed_at ||
    !cart.sales_channel_id ||
    !input.sales_channel_ids.includes(cart.sales_channel_id) ||
    (cart.customer_id &&
      cart.customer?.has_account !== false &&
      cart.customer_id !== input.customer_id)
  ) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not available")
  }

  const method = cart.shipping_methods?.find(
    (entry) => entry?.shipping_option_id === input.shipping_option_id
  )
  const pickup =
    method?.name === PICKUP_AT_SHOW_NAME ||
    isPickupAtShowOption(method?.shipping_option?.data)
  const { show } = input
  if (!method || pickup !== Boolean(show)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Delivery method changed"
    )
  }

  const fields = {
    pickup_show_id: show?.id ?? "",
    pickup_show_datetime: show?.datetime ?? "",
    pickup_show_title: show?.title ?? "",
    pickup_show_venue: show?.venue ?? "",
    pickup_show_city: show?.city ?? "",
    pickup_show_country: show?.country ?? "",
  }
  const changed = Object.entries(fields).some(
    ([key, value]) => (cart.metadata?.[key] ?? "") !== value
  )
  return {
    fields,
    updates: changed
      ? [{ id: cart.id, metadata: { ...cart.metadata, ...fields } }]
      : [],
  }
}

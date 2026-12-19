import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { dropInvalidCartShippingMethods } from "../lib/cart-pack"

export default async function cartShippingPackType({
  event: { data },
  container,
}: SubscriberArgs<{ id?: string }>) {
  const cartId = data.id
  if (!cartId) {
    return
  }

  await dropInvalidCartShippingMethods(container, cartId)
}

export const config: SubscriberConfig = {
  event: "cart.updated",
}

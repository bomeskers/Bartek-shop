import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  listShippingOptionsForCartWithPricingWorkflow,
  listShippingOptionsForCartWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  resolveCartPackSource,
  type LoadedCartPackSource,
} from "../../lib/cart-pack"
import { shippingOptionsContextFromCart } from "../../lib/product-shipping"

const setPackContext = async (
  cart: LoadedCartPackSource | null | undefined,
  container: Parameters<typeof resolveCartPackSource>[0]
) => {
  const packCart = await resolveCartPackSource(container, cart)
  if (!packCart) {
    return new StepResponse({})
  }

  return new StepResponse(
    shippingOptionsContextFromCart(packCart.items, packCart.country_code)
  )
}

listShippingOptionsForCartWorkflow.hooks.setShippingOptionsContext(
  async ({ cart }, { container }) => setPackContext(cart, container)
)

listShippingOptionsForCartWithPricingWorkflow.hooks.setShippingOptionsContext(
  async ({ cart }, { container }) => setPackContext(cart, container)
)

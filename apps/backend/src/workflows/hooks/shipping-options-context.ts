import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  listShippingOptionsForCartWithPricingWorkflow,
  listShippingOptionsForCartWorkflow,
} from "@medusajs/medusa/core-flows"
import { loadCartPackContext } from "../../lib/cart-pack"
import { shippingOptionsContextFromCart } from "../../lib/product-shipping"

const setPackContext = async (
  cartId: string | undefined,
  container: Parameters<typeof loadCartPackContext>[0]
) => {
  if (!cartId) {
    return new StepResponse({})
  }

  const cart = await loadCartPackContext(container, cartId)
  if (!cart) {
    return new StepResponse({})
  }

  return new StepResponse(
    shippingOptionsContextFromCart(cart.items, cart.country_code)
  )
}

listShippingOptionsForCartWorkflow.hooks.setShippingOptionsContext(
  async ({ cart }, { container }) => setPackContext(cart.id, container)
)

listShippingOptionsForCartWithPricingWorkflow.hooks.setShippingOptionsContext(
  async ({ cart }, { container }) => setPackContext(cart.id, container)
)

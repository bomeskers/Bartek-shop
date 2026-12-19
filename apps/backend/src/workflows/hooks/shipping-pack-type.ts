import { MedusaError } from "@medusajs/framework/utils"
import { addShippingMethodToCartWorkflow } from "@medusajs/medusa/core-flows"
import { shippingOptionMatchesCart } from "../../lib/cart-pack"

addShippingMethodToCartWorkflow.hooks.validate(
  async ({ input, cart }, { container }) => {
    const cartId = input.cart_id ?? cart?.id
    if (!cartId) {
      return
    }
    const optionIds = (input.options ?? []).map((option) => option.id)
    for (const optionId of optionIds) {
      if (!(await shippingOptionMatchesCart(container, cartId, optionId))) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "This shipping option is not available for the current cart."
        )
      }
    }
  }
)

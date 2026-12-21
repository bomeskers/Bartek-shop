import { MedusaError } from "@medusajs/framework/utils"
import { addShippingMethodToCartWorkflow } from "@medusajs/medusa/core-flows"
import { shippingOptionMatchesLoadedCart } from "../../lib/cart-pack"

addShippingMethodToCartWorkflow.hooks.validate(
  async ({ input, cart }, { container }) => {
    const optionIds = (input.options ?? []).map((option) => option.id)
    for (const optionId of optionIds) {
      if (!(await shippingOptionMatchesLoadedCart(container, cart, optionId))) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "This shipping option is not available for the current cart."
        )
      }
    }
  }
)

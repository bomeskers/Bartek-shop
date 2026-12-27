import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  releaseLockStep,
  updateCartsStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { preparePickupUpdate, type PickupInput } from "../lib/cart-pickup"

// Only the show changes. The standard shipping workflow still owns the
// shipping method, prices, taxes, promotions and payment collection.
export const savePickupShowWorkflow = createWorkflow(
  "save-pickup-show",
  function (input: PickupInput) {
    acquireLockStep({ key: input.cart_id, timeout: 2, ttl: 10 })
    const { data } = useQueryGraphStep({
      entity: "cart",
      fields: [
        "id",
        "completed_at",
        "sales_channel_id",
        "customer_id",
        "customer.has_account",
        "metadata",
        "shipping_methods.name",
        "shipping_methods.shipping_option_id",
        "shipping_methods.shipping_option.data",
      ],
      filters: { id: input.cart_id },
    })
    const change = transform({ data, input }, ({ data, input }) =>
      preparePickupUpdate(data[0], input)
    )
    updateCartsStep(change.updates)
    releaseLockStep({ key: input.cart_id })
    return new WorkflowResponse({ metadata: change.fields })
  }
)

import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  sendNotificationsStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { emailIdempotencyKey } from "../lib/shop-email"
import { EMAIL_TEMPLATES } from "../modules/resend/service"

type WorkflowInput = {
  id: string
}

export const sendOrderCanceledWorkflow = createWorkflow(
  "send-order-canceled",
  (input: WorkflowInput) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "email",
        "currency_code",
        "total",
        "items.*",
        "shipping_address.*",
      ],
      filters: { id: input.id },
      options: { throwIfKeyNotFound: true },
    })

    const notification = when({ orders }, ({ orders }) => !!orders[0]?.email).then(
      () => {
        const payload = transform({ orders }, ({ orders }) => {
          const order = orders[0]
          return [
            {
              to: order.email!,
              channel: "email",
              template: EMAIL_TEMPLATES.ORDER_CANCELED,
              data: {
                order,
              },
              trigger_type: "order.canceled",
              resource_id: order.id,
              resource_type: "order",
              idempotency_key: emailIdempotencyKey("order-canceled", order.id),
            },
          ]
        })
        return sendNotificationsStep(payload)
      }
    )

    return new WorkflowResponse({ notification })
  }
)

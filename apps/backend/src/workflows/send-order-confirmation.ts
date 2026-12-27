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
import {
  emailIdempotencyKey,
  orderConfirmationBcc,
  storefrontPath,
} from "../lib/shop-email"
import { EMAIL_TEMPLATES } from "../modules/resend/service"

type WorkflowInput = {
  id: string
}

export const sendOrderConfirmationWorkflow = createWorkflow(
  "send-order-confirmation",
  (input: WorkflowInput) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "created_at",
        "email",
        "currency_code",
        "total",
        "item_total",
        "shipping_total",
        "discount_total",
        "tax_total",
        "items.*",
        "shipping_address.*",
        "shipping_methods.*",
        "metadata",
      ],
      filters: { id: input.id },
      options: { throwIfKeyNotFound: true },
    })

    const notification = when({ orders }, ({ orders }) => !!orders[0]?.email).then(
      () => {
        const payload = transform({ orders }, ({ orders }) => {
          const order = orders[0]
          const bcc = orderConfirmationBcc(order.email)
          return [
            {
              to: order.email!,
              channel: "email",
              template: EMAIL_TEMPLATES.ORDER_PLACED,
              data: {
                order,
                order_url: storefrontPath(`/order/${order.id}/confirmed`),
              },
              ...(bcc ? { provider_data: { bcc } } : {}),
              trigger_type: "order.placed",
              resource_id: order.id,
              resource_type: "order",
              idempotency_key: emailIdempotencyKey("order-placed", order.id),
            },
          ]
        })
        return sendNotificationsStep(payload)
      }
    )

    return new WorkflowResponse({ notification })
  }
)

import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { sendNotificationsStep } from "@medusajs/medusa/core-flows"
import { EMAIL_TEMPLATES } from "../modules/resend/service"

type WorkflowInput = {
  order_id: string
  email: string
  display_id?: number | string | null
  tracking_number?: string | null
  tracking_url?: string | null
  carrier?: string | null
  order_url: string
  idempotency_key: string
}

export const sendOrderShippedWorkflow = createWorkflow(
  "send-order-shipped",
  (input: WorkflowInput) => {
    const payload = transform({ input }, ({ input }) => [
      {
        to: input.email,
        channel: "email",
        template: EMAIL_TEMPLATES.ORDER_SHIPPED,
        data: {
          display_id: input.display_id,
          tracking_number: input.tracking_number,
          tracking_url: input.tracking_url,
          carrier: input.carrier,
          order_url: input.order_url,
        },
        trigger_type: "order.shipped",
        resource_id: input.order_id,
        resource_type: "order",
        idempotency_key: input.idempotency_key,
      },
    ])
    const sent = sendNotificationsStep(payload)

    return new WorkflowResponse(sent)
  }
)

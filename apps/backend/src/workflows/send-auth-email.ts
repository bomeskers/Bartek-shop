import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { sendNotificationsStep } from "@medusajs/medusa/core-flows"
import { EMAIL_TEMPLATES } from "../modules/resend/service"

type VerificationInput = {
  email: string
  verification_url: string
  idempotency_key: string
}

type PasswordResetInput = {
  email: string
  reset_url: string
  idempotency_key: string
}

export const sendEmailVerificationWorkflow = createWorkflow(
  "send-email-verification",
  (input: VerificationInput) => {
    const payload = transform({ input }, ({ input }) => [
      {
        to: input.email,
        channel: "email",
        template: EMAIL_TEMPLATES.EMAIL_VERIFICATION,
        data: { verification_url: input.verification_url },
        trigger_type: "auth.verification_requested",
        resource_type: "auth",
        idempotency_key: input.idempotency_key,
      },
    ])
    const sent = sendNotificationsStep(payload)
    return new WorkflowResponse(sent)
  }
)

export const sendPasswordResetWorkflow = createWorkflow(
  "send-password-reset",
  (input: PasswordResetInput) => {
    const payload = transform({ input }, ({ input }) => [
      {
        to: input.email,
        channel: "email",
        template: EMAIL_TEMPLATES.PASSWORD_RESET,
        data: { reset_url: input.reset_url },
        trigger_type: "auth.password_reset",
        resource_type: "auth",
        idempotency_key: input.idempotency_key,
      },
    ])
    const sent = sendNotificationsStep(payload)
    return new WorkflowResponse(sent)
  }
)

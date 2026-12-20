import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  adminResetPasswordUrl,
  emailIdempotencyKey,
  storefrontPath,
} from "../lib/shop-email"
import { sendPasswordResetWorkflow } from "../workflows/send-auth-email"

export default async function passwordResetHandler({
  event: { data },
  container,
}: SubscriberArgs<{
  entity_id: string
  token: string
  actor_type: string
}>) {
  const email = data.entity_id
  if (!email || !data.token) {
    return
  }

  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const params = new URLSearchParams({ token: data.token, email })
  const resetUrl =
    data.actor_type === "customer"
      ? storefrontPath(`/reset-password?${params.toString()}`)
      : adminResetPasswordUrl(
          config.admin.backendUrl && config.admin.backendUrl !== "/"
            ? config.admin.backendUrl
            : process.env.MEDUSA_BACKEND_URL || "http://localhost:9000",
          config.admin.path || "/app",
          data.token,
          email
        )

  await sendPasswordResetWorkflow(container).run({
    input: {
      email,
      reset_url: resetUrl,
      idempotency_key: emailIdempotencyKey(
        "password-reset",
        `${email}-${data.token}`
      ),
    },
  })
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}

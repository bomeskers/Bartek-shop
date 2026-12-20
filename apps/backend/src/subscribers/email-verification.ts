import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { emailIdempotencyKey, storefrontPath } from "../lib/shop-email"
import { sendEmailVerificationWorkflow } from "../workflows/send-auth-email"

export default async function emailVerificationHandler({
  event: { data },
  container,
}: SubscriberArgs<{
  entity_id: string
  entity_type: string
  code: string
}>) {
  if (data.entity_type !== "email" || !data.entity_id || !data.code) {
    return
  }

  const params = new URLSearchParams({
    token: data.code,
    email: data.entity_id,
  })

  await sendEmailVerificationWorkflow(container).run({
    input: {
      email: data.entity_id,
      verification_url: storefrontPath(`/verify-account?${params.toString()}`),
      idempotency_key: emailIdempotencyKey(
        "email-verification",
        `${data.entity_id}-${data.code}`
      ),
    },
  })
}

export const config: SubscriberConfig = {
  event: "auth.verification_requested",
}

/**
 * Mark existing customer emails as verified so enabling verification does not
 * lock accounts that registered before this requirement.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/mark-existing-customers-verified.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

type AuthWriter = {
  listAuthIdentities: (
    filters: Record<string, unknown>,
    config?: Record<string, unknown>
  ) => Promise<
    Array<{
      id: string
      app_metadata?: Record<string, unknown> | null
      provider_identities?: Array<{
        entity_id: string
        provider: string
      }>
    }>
  >
  listAuthVerifications: (filters: Record<string, unknown>) => Promise<
    Array<{ id: string; verified_at?: string | Date | null }>
  >
  createAuthVerifications: (
    data: Record<string, unknown>
  ) => Promise<unknown>
  updateAuthVerifications: (
    data: Record<string, unknown>
  ) => Promise<unknown>
}

export default async function markExistingCustomersVerified({
  container,
}: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const auth = container.resolve(Modules.AUTH) as unknown as AuthWriter
  const identities = await auth.listAuthIdentities(
    {},
    { relations: ["provider_identities"] }
  )

  let updated = 0
  for (const identity of identities) {
    if (!identity.app_metadata?.customer_id) {
      continue
    }
    const emailIdentity = identity.provider_identities?.find(
      (provider) => provider.provider === "emailpass"
    )
    if (!emailIdentity?.entity_id) {
      continue
    }

    const existing = await auth.listAuthVerifications({
      auth_identity_id: identity.id,
      entity_id: emailIdentity.entity_id,
      entity_type: "email",
    })

    if (existing[0]?.verified_at) {
      continue
    }

    if (existing[0]) {
      await auth.updateAuthVerifications({
        id: existing[0].id,
        verified_at: new Date(),
      })
    } else {
      await auth.createAuthVerifications({
        auth_identity_id: identity.id,
        entity_id: emailIdentity.entity_id,
        entity_type: "email",
        code_provider: "token",
        verified_at: new Date(),
        requested_at: new Date(),
      })
    }
    updated += 1
  }

  logger.info(`Marked ${updated} existing customer emails as verified`)
}

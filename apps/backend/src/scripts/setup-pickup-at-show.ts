/**
 * Idempotent setup for the free "Pick up at show" shipping option.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/setup-pickup-at-show.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensurePickupAtShow } from "../lib/ensure-pickup-at-show"

export default async function setupPickupAtShow({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  await ensurePickupAtShow(container, logger)
}

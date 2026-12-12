import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * The starter seed created a demo catalog. BARTEK products, regions and
 * shipping are imported by `src/scripts/import-bartek.ts` instead.
 */
export default async function initial_data_seed({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  logger.info(
    "Skipping demo catalog. Run `pnpm --filter @dtc/backend seed` to import BARTEK."
  )
}

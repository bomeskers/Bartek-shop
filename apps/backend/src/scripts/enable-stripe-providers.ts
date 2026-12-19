/**
 * Enables the default Stripe provider on every region when STRIPE_API_KEY is set.
 * Card, iDEAL, Bancontact and the other methods stay inside that one provider.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/enable-stripe-providers.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

const STRIPE_PROVIDER = "pp_stripe_stripe"

export default async function enableStripeProviders({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  if (!process.env.STRIPE_API_KEY) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "STRIPE_API_KEY is not set"
    )
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "payment_providers.id"],
  })

  for (const region of regions) {
    const current = (region.payment_providers ?? []).flatMap((provider) =>
      provider?.id ? [provider.id] : []
    )
    const next = [
      ...current.filter(
        (id) => id === STRIPE_PROVIDER || !id.startsWith("pp_stripe")
      ),
      STRIPE_PROVIDER,
    ]
    const paymentProviders = [...new Set(next)]
    const unchanged =
      paymentProviders.length === current.length &&
      paymentProviders.every((id) => current.includes(id))

    if (unchanged) {
      logger.info(`Region "${region.name}" already uses the default Stripe provider`)
      continue
    }

    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: {
          payment_providers: paymentProviders,
        },
      },
    })

    logger.info(`Enabled the default Stripe provider on region "${region.name}"`)
  }
}

/**
 * Product prices are stored in EUR, so tax-inclusive pricing must be enabled
 * on the currency as well as on each region.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/enable-eur-tax-inclusive.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateStoresWorkflow } from "@medusajs/medusa/core-flows"

export default async function enableEurTaxInclusive({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: stores } = await query.graph({
    entity: "store",
    fields: [
      "id",
      "supported_currencies.currency_code",
      "supported_currencies.is_default",
      "supported_currencies.is_tax_inclusive",
    ],
  })

  const store = stores[0]
  if (!store) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Store not found")
  }

  const supportedCurrencies = (store.supported_currencies ?? []).flatMap(
    (currency) => {
      if (!currency?.currency_code) {
        return []
      }

      const taxInclusive =
        "is_tax_inclusive" in currency
          ? Boolean(currency.is_tax_inclusive)
          : false

      return [
        {
          currency_code: currency.currency_code,
          is_default: Boolean(currency.is_default),
          is_tax_inclusive:
            currency.currency_code === "eur" ? true : taxInclusive,
        },
      ]
    }
  )

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        supported_currencies: supportedCurrencies,
      },
    },
  })

  logger.info("EUR prices are now tax inclusive.")
}

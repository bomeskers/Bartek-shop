import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createTaxRatesWorkflow,
  setTaxRateRulesWorkflow,
  updateTaxLinesWorkflow,
} from "@medusajs/medusa/core-flows"

const SHIPPING_TAX_CODE = "shipping-0"

type Query = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, unknown>> }>
}

const ids = (value: unknown) =>
  typeof value === "string" && value ? [value] : []

const sameIds = (left: string[], right: string[]) => {
  if (left.length !== right.length) {
    return false
  }
  const expected = new Set(right)
  return left.every((id) => expected.has(id))
}

export const ensureZeroShippingTax = async (
  container: ExecArgs["container"],
  logger?: { info: (message: string) => void }
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id"],
  })
  const shippingOptionIds = shippingOptions.flatMap((option) => ids(option.id))
  if (!shippingOptionIds.length) {
    return
  }

  const { data: defaultRates } = await query.graph({
    entity: "tax_rate",
    fields: ["id", "tax_region_id", "is_default"],
    filters: { is_default: true },
  })
  const taxRegionIds = [
    ...new Set(defaultRates.flatMap((rate) => ids(rate.tax_region_id))),
  ]
  if (!taxRegionIds.length) {
    return
  }

  const { data: shippingRates } = await query.graph({
    entity: "tax_rate",
    fields: [
      "id",
      "code",
      "tax_region_id",
      "rules.reference",
      "rules.reference_id",
    ],
    filters: { code: SHIPPING_TAX_CODE },
  })

  let updated = 0
  for (const taxRegionId of taxRegionIds) {
    let rate = shippingRates.find(
      (candidate) => candidate.tax_region_id === taxRegionId
    )
    if (!rate?.id) {
      const { result } = await createTaxRatesWorkflow(container).run({
        input: [
          {
            tax_region_id: taxRegionId,
            name: "Verzending",
            code: SHIPPING_TAX_CODE,
            rate: 0,
            is_default: false,
          },
        ],
      })
      rate = result[0] as unknown as Record<string, unknown>
    }
    if (!rate?.id || typeof rate.id !== "string") {
      continue
    }

    const currentRules = Array.isArray(rate.rules) ? rate.rules : []
    const currentOptionIds = currentRules.flatMap((rule) => {
      if (!rule || typeof rule !== "object") {
        return []
      }
      const entry = rule as { reference?: string; reference_id?: string }
      return entry.reference === "shipping_option"
        ? ids(entry.reference_id)
        : []
    })
    if (sameIds(currentOptionIds, shippingOptionIds)) {
      continue
    }

    await setTaxRateRulesWorkflow(container).run({
      input: {
        tax_rate_ids: [rate.id],
        rules: shippingOptionIds.map((reference_id) => ({
          reference: "shipping_option",
          reference_id,
        })),
      },
    })
    updated += 1
  }

  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "completed_at", "shipping_methods.id"],
  })
  const openCarts = carts.filter((cart) => {
    if (cart.completed_at || typeof cart.id !== "string") {
      return false
    }
    return Array.isArray(cart.shipping_methods) && cart.shipping_methods.length
  })
  for (const cart of openCarts) {
    await updateTaxLinesWorkflow(container).run({
      input: {
        cart_id: String(cart.id),
        force_tax_calculation: true,
      },
    })
  }

  logger?.info(
    `Shipping tax is 0% for ${taxRegionIds.length} tax regions. Updated ${updated} rates and refreshed ${openCarts.length} carts.`
  )
}

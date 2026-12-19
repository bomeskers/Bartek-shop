/**
 * Idempotent Sendcloud setup: stock location, product weights, calculated
 * home-delivery and mailbox options, and hiding the old manual storefront rates.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/setup-sendcloud.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createShippingOptionsWorkflow,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
  updateShippingOptionsWorkflow,
  updateStockLocationsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  PRODUCT_SHIPPING,
  STOCK_LOCATION_ADDRESS,
  type PackType,
} from "../lib/product-shipping"
import { ensureZeroShippingTax } from "../lib/shipping-tax"

const SENDCLOUD_PROVIDER_ID = "sendcloud-fulfillment_sendcloud-fulfillment"

type SendcloudMethod = {
  id: number
  name: string
  carrier: string
  min_weight?: string | number | null
  max_weight?: string | number | null
  countries?: { iso_2?: string }[]
  service_point_input?: string | null
}

const PARCEL_METHODS: Record<string, number[]> = {
  Nederland: [1],
  Europa: [10356, 3801],
  Wereld: [84],
}

const MAILBOX_METHODS: Record<string, number[]> = {
  Nederland: [30021],
  Europa: [29316, 29317, 29318, 29319, 29320, 29321],
  Wereld: [29316, 29317, 29318, 29319, 29320, 29321],
}

const sendcloudAuthHeader = () => {
  const key = process.env.SENDCLOUD_API_KEY
  const secret = process.env.SENDCLOUD_API_SECRET
  if (!key || !secret) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "SENDCLOUD_API_KEY and SENDCLOUD_API_SECRET are required"
    )
  }
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`
}

const fetchSendcloudMethods = async () => {
  const base = (
    process.env.SENDCLOUD_BASE_URL || "https://panel.sendcloud.sc/api/v2"
  ).replace(/\/$/, "")
  const response = await fetch(`${base}/shipping_methods`, {
    headers: {
      Authorization: sendcloudAuthHeader(),
      Accept: "application/json",
    },
  })
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Sendcloud shipping methods returned ${response.status}`
    )
  }
  const body = (await response.json()) as { shipping_methods?: SendcloudMethod[] }
  return body.shipping_methods ?? []
}

const kgToGrams = (value: string | number | null | undefined) => {
  if (value == null || value === "") {
    return undefined
  }
  const amount = Number(value)
  return Number.isFinite(amount) ? Math.round(amount * 1000) : undefined
}

const optionTypeCode = (methodId: number, zoneName: string) =>
  `sendcloud-${methodId}-${zoneName.toLowerCase()}`

const optionMethodId = (data: unknown) => {
  if (!data || typeof data !== "object" || !("id" in data)) {
    return null
  }
  const id = (data as { id?: unknown }).id
  return id == null || id === "" ? null : String(id)
}

const optionData = (
  method: SendcloudMethod,
  packType: PackType
): Record<string, unknown> => {
  const data: Record<string, unknown> = {
    id: String(method.id),
    name: method.name,
    carrier: method.carrier,
    pack_type: packType,
    // Keep a single NL contract match for plugin price calculation.
    countries: [{ iso_2: "NL" }],
  }
  if (packType === "mailbox") {
    const minWeight = kgToGrams(method.min_weight)
    const maxWeight = kgToGrams(method.max_weight)
    if (minWeight != null) {
      data.min_weight = minWeight
    }
    if (maxWeight != null) {
      data.max_weight = maxWeight
    }
  }
  data.destination_countries = (method.countries ?? []).flatMap((country) =>
    country.iso_2 ? [{ iso_2: country.iso_2.toUpperCase() }] : []
  )
  return data
}

const storefrontRules = (enabled: boolean) => [
  {
    attribute: "enabled_in_store",
    value: enabled ? "true" : "false",
    operator: "eq" as const,
  },
  { attribute: "is_return", value: "false", operator: "eq" as const },
]

const optionEnabledInStore = (option: {
  rules?: Array<{ attribute?: string | null; value?: unknown }> | null
}) =>
  option.rules?.some(
    (rule) =>
      rule.attribute === "enabled_in_store" && String(rule.value) === "true"
  ) ?? false

const allowedMethodIds = (zoneName: string) =>
  new Set([
    ...(PARCEL_METHODS[zoneName] ?? []),
    ...(MAILBOX_METHODS[zoneName] ?? []),
  ])

export default async function setupSendcloud({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "address.address_1"],
  })
  const location = locations.find((item) => item.name === "Amsterdam")
  if (!location?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Stock location Amsterdam was not found"
    )
  }

  await updateStockLocationsWorkflow(container).run({
    input: {
      selector: { id: location.id },
      update: { address: STOCK_LOCATION_ADDRESS },
    },
  })

  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: SENDCLOUD_PROVIDER_ID },
    })
  } catch (error) {
    logger.info(
      `Sendcloud provider already linked to Amsterdam: ${
        error instanceof Error ? error.message : "unknown"
      }`
    )
  }

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfileId = profiles[0]?.id
  if (!shippingProfileId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Shipping profile was not found"
    )
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "weight",
      "origin_country",
      "variants.id",
      "shipping_profile.id",
    ],
  })
  const productUpdates = products.flatMap((product) => {
    const shipping = product.handle ? PRODUCT_SHIPPING[product.handle] : undefined
    if (!shipping) {
      return []
    }
    return [
      {
        id: product.id,
        weight: shipping.weight,
        origin_country: shipping.origin_country,
        shipping_profile_id: shippingProfileId,
      },
    ]
  })
  if (productUpdates.length) {
    await updateProductsWorkflow(container).run({
      input: { products: productUpdates },
    })
  }

  const variantUpdates = products.flatMap((product) => {
    const shipping = product.handle ? PRODUCT_SHIPPING[product.handle] : undefined
    if (!shipping) {
      return []
    }
    return (product.variants ?? []).flatMap((variant) =>
      variant?.id
        ? [
            {
              id: variant.id,
              weight: shipping.weight,
              origin_country: shipping.origin_country,
            },
          ]
        : []
    )
  })
  if (variantUpdates.length) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    })
  }

  const methods = await fetchSendcloudMethods()
  const methodsById = new Map(methods.map((method) => [method.id, method]))

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "provider_id",
      "service_zone_id",
      "service_zone.name",
      "shipping_profile_id",
      "data",
      "type.code",
      "rules.attribute",
      "rules.value",
    ],
  })

  const { data: serviceZones } = await query.graph({
    entity: "service_zone",
    fields: ["id", "name"],
  })

  const buildCreates = (
    zoneMethods: Record<string, number[]>,
    packType: PackType
  ) =>
    Object.entries(zoneMethods).flatMap(([zoneName, methodIds]) => {
      const zone = serviceZones.find((candidate) => candidate.name === zoneName)
      if (!zone?.id) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Service zone ${zoneName} was not found`
        )
      }

      return methodIds.flatMap((methodId) => {
        const method = methodsById.get(methodId)
        if (!method) {
          logger.warn(`Sendcloud method ${methodId} is not available`)
          return []
        }
        if (method.service_point_input === "required") {
          return []
        }
        const name = `${method.name} (${zoneName})`
        const typeCode = optionTypeCode(methodId, zoneName)
        const alreadyExists = shippingOptions.some((option) => {
          if (option.provider_id !== SENDCLOUD_PROVIDER_ID) {
            return false
          }
          const sameZone =
            option.service_zone_id === zone.id ||
            option.service_zone?.name === zoneName
          if (!sameZone) {
            return false
          }
          if (optionMethodId(option.data) === String(methodId)) {
            return true
          }
          return option.type?.code === typeCode
        })
        if (alreadyExists) {
          return []
        }
        return [
          {
            name,
            price_type: "calculated" as const,
            provider_id: SENDCLOUD_PROVIDER_ID,
            service_zone_id: zone.id,
            shipping_profile_id: shippingProfileId,
            data: optionData(method, packType),
            type: {
              label: method.name,
              description:
                packType === "mailbox"
                  ? "Brievenbus via Sendcloud."
                  : "Live tarief via Sendcloud.",
              code: typeCode,
            },
            rules: storefrontRules(true),
          },
        ]
      })
    })

  const toCreate = [
    ...buildCreates(PARCEL_METHODS, "parcel"),
    ...buildCreates(MAILBOX_METHODS, "mailbox"),
  ]

  if (toCreate.length) {
    await createShippingOptionsWorkflow(container).run({
      input: toCreate,
    })
  }

  const { data: currentOptions } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "provider_id",
      "service_zone_id",
      "service_zone.name",
      "data",
      "type.code",
      "rules.attribute",
      "rules.value",
    ],
  })

  const sendcloudOptions = currentOptions.filter(
    (option) => option.provider_id === SENDCLOUD_PROVIDER_ID
  )
  const optionUpdates = sendcloudOptions.flatMap((option) => {
    const zoneName = option.service_zone?.name
    const current = (option.data ?? {}) as Record<string, unknown>
    const methodId = Number(current.id)
    const method = methodsById.get(methodId)
    if (!zoneName || !method) {
      return []
    }
    const packType: PackType | null = MAILBOX_METHODS[zoneName]?.includes(
      methodId
    )
      ? "mailbox"
      : PARCEL_METHODS[zoneName]?.includes(methodId)
        ? "parcel"
        : null
    if (!packType) {
      return []
    }
    const nextData = {
      ...current,
      ...optionData(method, packType),
    }
    if (
      current.pack_type === nextData.pack_type &&
      current.min_weight === nextData.min_weight &&
      current.max_weight === nextData.max_weight &&
      JSON.stringify(current.destination_countries ?? null) ===
        JSON.stringify(nextData.destination_countries ?? null)
    ) {
      return []
    }
    return [{ id: option.id, data: nextData }]
  })
  if (optionUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: optionUpdates,
    })
  }

  const availabilityUpdates = sendcloudOptions.flatMap((option) => {
    const zoneName = option.service_zone?.name
    const methodId = Number((option.data as { id?: unknown } | null)?.id)
    if (!zoneName || !Number.isFinite(methodId)) {
      return []
    }
    const shouldEnable = allowedMethodIds(zoneName).has(methodId)
    if (optionEnabledInStore(option) === shouldEnable) {
      return []
    }
    return [{ id: option.id, rules: storefrontRules(shouldEnable) }]
  })
  if (availabilityUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: availabilityUpdates,
    })
  }

  const manualOptions = currentOptions.filter(
    (option) => option.provider_id === "manual_manual"
  )
  if (manualOptions.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: manualOptions.map((option) => ({
        id: option.id,
        rules: storefrontRules(false),
      })),
    })
  }

  await ensureZeroShippingTax(container, logger)

  logger.info(
    `Sendcloud setup finished. Created ${toCreate.length} shipping options.`
  )
}

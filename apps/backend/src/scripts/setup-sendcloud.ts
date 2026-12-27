/**
 * Idempotent Sendcloud setup: stock location, product weights, flat
 * home-delivery and mailbox options priced from Sendcloud, and hiding the old
 * manual storefront rates.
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
  countrySupportsMailbox,
  isPickupAtShowOption,
  type PackType,
} from "../lib/product-shipping"
import {
  fetchSendcloudPrice,
  mailboxQuoteWeightGrams,
  mapWithConcurrency,
  resolveSendcloudPricingContext,
} from "../lib/sendcloud-prices"
import { isPickupAtShowCode } from "../lib/pickup-at-show"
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

const optionTypeCode = (
  methodId: number,
  zoneName: string,
  countryCode: string
) =>
  `sendcloud-${methodId}-${zoneName.toLowerCase()}-${countryCode.toLowerCase()}`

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

const countryOptionData = (
  method: SendcloudMethod,
  packType: PackType,
  countryCode: string
) => ({
  ...optionData(method, packType),
  destination_countries: [{ iso_2: countryCode.toUpperCase() }],
})

const methodCountries = (method: SendcloudMethod) =>
  (method.countries ?? []).flatMap((country) =>
    country.iso_2 ? [country.iso_2.toUpperCase()] : []
  )

const zoneCountries = (zone: {
  geo_zones?: Array<{ country_code?: string | null }> | null
}) =>
  (zone.geo_zones ?? []).flatMap((geoZone) =>
    geoZone.country_code ? [geoZone.country_code.toUpperCase()] : []
  )

const optionCountries = (
  method: SendcloudMethod,
  zone: { geo_zones?: Array<{ country_code?: string | null }> | null }
) => {
  const allowed = new Set(methodCountries(method))
  return zoneCountries(zone).filter((country) => allowed.has(country))
}

const quoteWeightGrams = (method: SendcloudMethod, packType: PackType) =>
  packType === "mailbox"
    ? mailboxQuoteWeightGrams(method.min_weight, method.max_weight)
    : 194

const storefrontRules = (enabled: boolean) => [
  {
    attribute: "enabled_in_store",
    value: enabled ? "true" : "false",
    operator: "eq" as const,
  },
  { attribute: "is_return", value: "false", operator: "eq" as const },
]

const optionRules = (
  enabled: boolean,
  quote?: {
    country: string
    packType: PackType
    method: SendcloudMethod
  }
) => {
  const rules: Array<{
    attribute: string
    operator: "eq" | "gte" | "lte"
    value: string
  }> = [...storefrontRules(enabled)]
  if (!quote) {
    return rules
  }

  rules.push(
    {
      attribute: "country_code",
      operator: "eq",
      value: quote.country.toLowerCase(),
    },
    {
      attribute: "pack_type",
      operator: "eq",
      value: quote.packType,
    }
  )

  if (quote.packType === "mailbox") {
    const minWeight = kgToGrams(quote.method.min_weight)
    const maxWeight = kgToGrams(quote.method.max_weight)
    if (minWeight != null) {
      rules.push({
        attribute: "cart_weight",
        operator: "gte",
        value: String(minWeight),
      })
    }
    if (maxWeight != null) {
      rules.push({
        attribute: "cart_weight",
        operator: "lte",
        value: String(maxWeight),
      })
    }
  }

  return rules
}

const optionEnabledInStore = (option: {
  rules?: Array<{ attribute?: string | null; value?: unknown }> | null
}) =>
  option.rules?.some(
    (rule) =>
      rule.attribute === "enabled_in_store" && String(rule.value) === "true"
  ) ?? false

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
      "hs_code",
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
        hs_code: shipping.hs_code,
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
              hs_code: shipping.hs_code,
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
    fields: ["id", "name", "geo_zones.country_code"],
  })

  const pricingContext = await resolveSendcloudPricingContext()
  const countryQuotes: Array<{
    zoneName: string
    zoneId: string
    method: SendcloudMethod
    packType: PackType
    country: string
    amount: number
  }> = []

  const collectQuotes = async (
    zoneMethods: Record<string, number[]>,
    packType: PackType
  ) => {
    for (const [zoneName, methodIds] of Object.entries(zoneMethods)) {
      const zone = serviceZones.find((candidate) => candidate.name === zoneName)
      if (!zone?.id) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Service zone ${zoneName} was not found`
        )
      }
      for (const methodId of methodIds) {
        const method = methodsById.get(methodId)
        if (!method) {
          logger.warn(`Sendcloud method ${methodId} is not available`)
          continue
        }
        if (method.service_point_input === "required") {
          continue
        }
        const countries = optionCountries(method, zone).filter(
          (country) => packType !== "mailbox" || countrySupportsMailbox(country)
        )
        const grams = quoteWeightGrams(method, packType)
        const quotes = await mapWithConcurrency(countries, 6, async (country) => {
          const amount = await fetchSendcloudPrice({
            methodId: method.id,
            toCountry: country,
            grams,
            ...pricingContext,
          })
          return { country, amount }
        })
        const priced = quotes.flatMap((quote) =>
          quote.amount == null ? [] : [{ ...quote, amount: quote.amount }]
        )
        if (!priced.length) {
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            `Sendcloud returned no prices for method ${method.id} in ${zoneName}`
          )
        }
        if (packType === "parcel" && priced.length !== countries.length) {
          const missing = countries.filter(
            (country) => !priced.some((quote) => quote.country === country)
          )
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            `Sendcloud parcel prices missing for method ${method.id}: ${missing.join(", ")}`
          )
        }
        logger.info(
          `Quoted ${priced.length} ${packType} prices for method ${method.id} (${zoneName})`
        )
        for (const quote of priced) {
          countryQuotes.push({
            zoneName,
            zoneId: zone.id,
            method,
            packType,
            country: quote.country,
            amount: quote.amount,
          })
        }
      }
    }
  }

  await collectQuotes(PARCEL_METHODS, "parcel")
  await collectQuotes(MAILBOX_METHODS, "mailbox")

  const toCreate = countryQuotes.flatMap((quote) => {
    const typeCode = optionTypeCode(
      quote.method.id,
      quote.zoneName,
      quote.country
    )
    const alreadyExists = shippingOptions.some(
      (option) =>
        option.provider_id === SENDCLOUD_PROVIDER_ID &&
        option.type?.code === typeCode
    )
    if (alreadyExists) {
      return []
    }
    return [
      {
        name: `${quote.method.name} (${quote.country})`,
        price_type: "flat" as const,
        provider_id: SENDCLOUD_PROVIDER_ID,
        service_zone_id: quote.zoneId,
        shipping_profile_id: shippingProfileId,
        data: countryOptionData(quote.method, quote.packType, quote.country),
        prices: [{ currency_code: "eur", amount: quote.amount }],
        type: {
          label: quote.method.name,
          description:
            quote.packType === "mailbox"
              ? "Brievenbus via Sendcloud."
              : "Vast tarief via Sendcloud.",
          code: typeCode,
        },
        rules: optionRules(true, quote),
      },
    ]
  })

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
      "price_type",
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
  const quotesByCode = new Map(
    countryQuotes.map((quote) => [
      optionTypeCode(quote.method.id, quote.zoneName, quote.country),
      quote,
    ])
  )
  const optionUpdates = sendcloudOptions.flatMap((option) => {
    const quote = option.type?.code
      ? quotesByCode.get(option.type.code)
      : undefined
    if (!quote) {
      return []
    }
    return [
      {
        id: option.id,
        name: `${quote.method.name} (${quote.country})`,
        price_type: "flat" as const,
        data: countryOptionData(quote.method, quote.packType, quote.country),
        prices: [{ currency_code: "eur", amount: quote.amount }],
        rules: optionRules(true, quote),
      },
    ]
  })
  if (optionUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: optionUpdates,
    })
  }

  const availabilityUpdates = sendcloudOptions.flatMap((option) => {
    const quote = option.type?.code
      ? quotesByCode.get(option.type.code)
      : undefined
    const shouldEnable = Boolean(quote)
    if (optionEnabledInStore(option) === shouldEnable) {
      return []
    }
    return [{ id: option.id, rules: optionRules(shouldEnable, quote) }]
  })
  if (availabilityUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: availabilityUpdates,
    })
  }

  const manualOptions = currentOptions.filter(
    (option) =>
      option.provider_id === "manual_manual" &&
      !isPickupAtShowCode(option.type?.code) &&
      !isPickupAtShowOption(
        (option.data ?? {}) as { pickup_at_show?: boolean | string | null }
      )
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

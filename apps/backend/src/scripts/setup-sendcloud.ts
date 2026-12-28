/**
 * Idempotent Sendcloud setup: stock location, product weights, one flat
 * shipping option per zone and method with country prices, and retiring the
 * old per-country and manual storefront rates.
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
  createStockLocationsWorkflow,
  deleteShippingOptionsWorkflow,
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
import {
  ARCHIVED_SHIPPING_SET_NAME,
  ARCHIVED_SHIPPING_ZONE_NAME,
  defaultGroupedOptionPrice,
  groupedOptionData,
  groupedOptionPrices,
  groupedOptionRules,
  groupedOptionTypeCode,
  groupCountryQuotes,
  missingConfiguredGroups,
  priceSetPricesFromFlat,
  quotesFromExistingOptions,
  type CountryQuote,
  type ExistingShippingOption,
  type GroupedQuote,
} from "../lib/sendcloud-options"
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

type Query = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, unknown>> }>
}

type FulfillmentSet = {
  id: string
  name?: string | null
  service_zones?: Array<{ id?: string; name?: string | null }> | null
}

const stringField = (value: unknown) =>
  typeof value === "string" && value ? value : null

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

const OPTION_FIELDS = [
  "id",
  "name",
  "price_type",
  "provider_id",
  "service_zone_id",
  "service_zone.name",
  "shipping_profile_id",
  "data",
  "type.code",
  "rules.attribute",
  "rules.value",
  "prices.amount",
  "prices.currency_code",
  "prices.price_rules.attribute",
  "prices.price_rules.value",
  "price_set.prices.amount",
  "price_set.prices.currency_code",
  "price_set.prices.price_rules.attribute",
  "price_set.prices.price_rules.value",
]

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

const configuredGroups = () => {
  const groups: Array<{
    zoneName: string
    methodId: number
    packType: PackType
  }> = []
  for (const [zoneName, methodIds] of Object.entries(PARCEL_METHODS)) {
    for (const methodId of methodIds) {
      groups.push({ zoneName, methodId, packType: "parcel" })
    }
  }
  for (const [zoneName, methodIds] of Object.entries(MAILBOX_METHODS)) {
    for (const methodId of methodIds) {
      groups.push({ zoneName, methodId, packType: "mailbox" })
    }
  }
  return groups
}

const chunks = <T>(items: T[], size: number) => {
  const batches: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size))
  }
  return batches
}

const shippingOptionIdsFrom = (
  rows: Array<Record<string, unknown>>,
  path: "shipping_methods" | "shipping_option_id"
) => {
  const ids = new Set<string>()
  for (const row of rows) {
    if (path === "shipping_option_id") {
      if (typeof row.shipping_option_id === "string" && row.shipping_option_id) {
        ids.add(row.shipping_option_id)
      }
      continue
    }
    const methods = Array.isArray(row.shipping_methods)
      ? row.shipping_methods
      : []
    for (const method of methods) {
      const optionId =
        method && typeof method === "object"
          ? (method as { shipping_option_id?: unknown }).shipping_option_id
          : null
      if (typeof optionId === "string" && optionId) {
        ids.add(optionId)
      }
    }
  }
  return ids
}

const usedShippingOptionIds = async (query: Query) => {
  const used = new Set<string>()
  const [{ data: carts }, { data: orders }, { data: fulfillments }] =
    await Promise.all([
      query.graph({
        entity: "cart",
        fields: ["shipping_methods.shipping_option_id"],
      }),
      query.graph({
        entity: "order",
        fields: ["shipping_methods.shipping_option_id"],
      }),
      query.graph({
        entity: "fulfillment",
        fields: ["shipping_option_id"],
      }),
    ])

  for (const id of shippingOptionIdsFrom(carts, "shipping_methods")) {
    used.add(id)
  }
  for (const id of shippingOptionIdsFrom(orders, "shipping_methods")) {
    used.add(id)
  }
  for (const id of shippingOptionIdsFrom(fulfillments, "shipping_option_id")) {
    used.add(id)
  }
  return used
}

const ensureArchiveZone = async (
  container: ExecArgs["container"],
  query: Query,
  logger: { info: (message: string) => void }
) => {
  const fulfillment = container.resolve(Modules.FULFILLMENT) as {
    createFulfillmentSets: (data: {
      name: string
      type: "shipping"
      service_zones: Array<{
        name: string
        geo_zones: Array<{ country_code: string; type: "country" }>
      }>
    }) => Promise<FulfillmentSet>
  }

  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: ["id", "name", "service_zones.id", "service_zones.name"],
  })
  let fulfillmentSet = fulfillmentSets.find(
    (set) => set.name === ARCHIVED_SHIPPING_SET_NAME
  ) as FulfillmentSet | undefined

  if (!fulfillmentSet?.id) {
    fulfillmentSet = await fulfillment.createFulfillmentSets({
      name: ARCHIVED_SHIPPING_SET_NAME,
      type: "shipping",
      service_zones: [
        {
          name: ARCHIVED_SHIPPING_ZONE_NAME,
          geo_zones: [{ country_code: "nl", type: "country" }],
        },
      ],
    })
    logger.info("Created archived shipping fulfillment set")
  }

  let serviceZoneId = fulfillmentSet.service_zones?.find(
    (zone) => zone.name === ARCHIVED_SHIPPING_ZONE_NAME
  )?.id
  if (!serviceZoneId) {
    const { data: serviceZones } = await query.graph({
      entity: "service_zone",
      fields: ["id", "name", "fulfillment_set_id"],
    })
    serviceZoneId = serviceZones.find(
      (zone) =>
        zone.name === ARCHIVED_SHIPPING_ZONE_NAME &&
        zone.fulfillment_set_id === fulfillmentSet?.id
    )?.id as string | undefined
  }
  if (!serviceZoneId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Archived shipping service zone was not created"
    )
  }

  // Keep the archive set off the shop location so checkout no longer loads
  // these rows, but attach a separate location so option updates still pass
  // provider validation.
  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  let archiveLocationId = stringField(
    locations.find((location) => location.name === ARCHIVED_SHIPPING_SET_NAME)
      ?.id
  )
  if (!archiveLocationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [{ name: ARCHIVED_SHIPPING_SET_NAME }],
      },
    })
    archiveLocationId = stringField(result[0]?.id)
    logger.info("Created archived shipping stock location")
  }
  if (!archiveLocationId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Archived shipping stock location was not created"
    )
  }

  const link = container.resolve(ContainerRegistrationKeys.LINK) as {
    create: (data: Record<string, Record<string, string>>) => Promise<unknown>
  }
  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: archiveLocationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: SENDCLOUD_PROVIDER_ID },
    })
  } catch (error) {
    logger.info(
      `Sendcloud provider already linked to archived shipping: ${
        error instanceof Error ? error.message : "unknown"
      }`
    )
  }
  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: archiveLocationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    })
  } catch (error) {
    logger.info(
      `Archived shipping fulfillment set already linked: ${
        error instanceof Error ? error.message : "unknown"
      }`
    )
  }

  return serviceZoneId
}

export default async function setupSendcloud({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query

  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "address.address_1"],
  })
  const location = locations.find((item) => item.name === "Amsterdam")
  const locationId = stringField(location?.id)
  if (!locationId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Stock location Amsterdam was not found"
    )
  }

  await updateStockLocationsWorkflow(container).run({
    input: {
      selector: { id: locationId },
      update: { address: STOCK_LOCATION_ADDRESS },
    },
  })

  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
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
  const shippingProfileId = stringField(profiles[0]?.id)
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
    const handle = stringField(product.handle)
    const productId = stringField(product.id)
    const shipping = handle ? PRODUCT_SHIPPING[handle] : undefined
    if (!shipping || !productId) {
      return []
    }
    return [
      {
        id: productId,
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
    const handle = stringField(product.handle)
    const shipping = handle ? PRODUCT_SHIPPING[handle] : undefined
    if (!shipping) {
      return []
    }
    const variants = Array.isArray(product.variants) ? product.variants : []
    return variants.flatMap((variant) => {
      const variantId =
        variant && typeof variant === "object"
          ? stringField((variant as { id?: unknown }).id)
          : null
      return variantId
        ? [
            {
              id: variantId,
              weight: shipping.weight,
              origin_country: shipping.origin_country,
              hs_code: shipping.hs_code,
            },
          ]
        : []
    })
  })
  if (variantUpdates.length) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    })
  }

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: OPTION_FIELDS,
  })

  const { data: serviceZones } = await query.graph({
    entity: "service_zone",
    fields: ["id", "name", "geo_zones.country_code"],
  })

  const countryQuotes: CountryQuote[] = quotesFromExistingOptions(
    shippingOptions as ExistingShippingOption[]
  )
  const missing = missingConfiguredGroups(countryQuotes, configuredGroups())
  if (missing.length) {
    logger.info(
      `Quoting Sendcloud for ${missing.length} shipping methods without stored country prices`
    )
    const methods = await fetchSendcloudMethods()
    const methodsById = new Map(methods.map((method) => [method.id, method]))
    const pricingContext = await resolveSendcloudPricingContext()

    for (const group of missing) {
      const zone = serviceZones.find((candidate) => candidate.name === group.zoneName)
      const zoneId = stringField(zone?.id)
      if (!zoneId) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Service zone ${group.zoneName} was not found`
        )
      }
      const method = methodsById.get(group.methodId)
      if (!method) {
        logger.warn(`Sendcloud method ${group.methodId} is not available`)
        continue
      }
      if (method.service_point_input === "required") {
        continue
      }
      const countries = optionCountries(method, {
        geo_zones: Array.isArray(zone?.geo_zones)
          ? (zone.geo_zones as Array<{ country_code?: string | null }>)
          : [],
      }).filter(
        (country) =>
          group.packType !== "mailbox" || countrySupportsMailbox(country)
      )
      const grams = quoteWeightGrams(method, group.packType)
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
          `Sendcloud returned no prices for method ${method.id} in ${group.zoneName}`
        )
      }
      if (group.packType === "parcel" && priced.length !== countries.length) {
        const missingCountries = countries.filter(
          (country) => !priced.some((quote) => quote.country === country)
        )
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Sendcloud parcel prices missing for method ${method.id}: ${missingCountries.join(", ")}`
        )
      }
      logger.info(
        `Quoted ${priced.length} ${group.packType} prices for method ${method.id} (${group.zoneName})`
      )
      const minWeightGrams = kgToGrams(method.min_weight)
      const maxWeightGrams = kgToGrams(method.max_weight)
      for (const quote of priced) {
        countryQuotes.push({
          zoneName: group.zoneName,
          zoneId,
          methodId: method.id,
          methodName: method.name,
          carrier: method.carrier,
          packType: group.packType,
          country: quote.country,
          amount: quote.amount,
          minWeightGrams:
            group.packType === "mailbox" ? minWeightGrams : undefined,
          maxWeightGrams:
            group.packType === "mailbox" ? maxWeightGrams : undefined,
        })
      }
    }
  } else {
    logger.info(
      `Reusing ${countryQuotes.length} stored Sendcloud country prices`
    )
  }

  const groupedQuotes = groupCountryQuotes(countryQuotes).filter((group) =>
    configuredGroups().some(
      (configured) =>
        configured.zoneName === group.zoneName &&
        configured.methodId === group.methodId &&
        configured.packType === group.packType
    )
  )
  if (groupedQuotes.length !== configuredGroups().length) {
    const missingGroups = missingConfiguredGroups(
      countryQuotes,
      configuredGroups()
    )
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Missing grouped Sendcloud quotes for ${missingGroups
        .map((group) => `${group.methodId}/${group.zoneName}`)
        .join(", ")}`
    )
  }

  const optionPayload = (group: GroupedQuote) => ({
    name: group.methodName,
    price_type: "flat" as const,
    provider_id: SENDCLOUD_PROVIDER_ID,
    service_zone_id: group.zoneId,
    shipping_profile_id: shippingProfileId,
    data: groupedOptionData(group),
    prices: [defaultGroupedOptionPrice(group)],
    type: {
      label: group.methodName,
      description:
        group.packType === "mailbox"
          ? "Brievenbus via Sendcloud."
          : "Vast tarief via Sendcloud.",
      code: groupedOptionTypeCode(group.methodId, group.zoneName),
    },
    rules: groupedOptionRules(true, group),
  })

  const applyGroupedPrices = async () => {
    const { data: pricedOptions } = await query.graph({
      entity: "shipping_option",
      fields: ["id", "type.code"],
    })
    const { data: priceSetLinks } = await query.graph({
      entity: "shipping_option_price_set",
      fields: ["shipping_option_id", "price_set_id"],
    })
    const priceSetByOptionId = new Map(
      priceSetLinks.flatMap((link) =>
        typeof link.shipping_option_id === "string" &&
        typeof link.price_set_id === "string"
          ? [[link.shipping_option_id, link.price_set_id] as const]
          : []
      )
    )
    const pricing = container.resolve(Modules.PRICING) as {
      updatePriceSets: (
        id: string,
        data: { prices: ReturnType<typeof priceSetPricesFromFlat> }
      ) => Promise<unknown>
    }

    for (const group of groupedQuotes) {
      const typeCode = groupedOptionTypeCode(group.methodId, group.zoneName)
      const option = pricedOptions.find((candidate) => {
        const code =
          candidate.type && typeof candidate.type === "object"
            ? (candidate.type as { code?: string }).code
            : undefined
        return code === typeCode
      })
      const priceSetId =
        typeof option?.id === "string"
          ? priceSetByOptionId.get(option.id)
          : undefined
      if (!option?.id || !priceSetId) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Price set missing for grouped shipping option ${typeCode}`
        )
      }
      await pricing.updatePriceSets(priceSetId, {
        prices: priceSetPricesFromFlat(groupedOptionPrices(group)),
      })
    }
  }

  const toCreate = groupedQuotes.flatMap((group) => {
    const typeCode = groupedOptionTypeCode(group.methodId, group.zoneName)
    const alreadyExists = shippingOptions.some(
      (option) =>
        option.provider_id === SENDCLOUD_PROVIDER_ID &&
        option.type &&
        typeof option.type === "object" &&
        (option.type as { code?: string }).code === typeCode
    )
    if (alreadyExists) {
      return []
    }
    return [optionPayload(group)]
  })

  if (toCreate.length) {
    await createShippingOptionsWorkflow(container).run({
      input: toCreate,
    })
  }

  const { data: currentOptions } = await query.graph({
    entity: "shipping_option",
    fields: OPTION_FIELDS,
  })

  const groupedByCode = new Map(
    groupedQuotes.map((group) => [
      groupedOptionTypeCode(group.methodId, group.zoneName),
      group,
    ])
  )
  const optionUpdates = currentOptions.flatMap((option) => {
    const code =
      option.type && typeof option.type === "object"
        ? (option.type as { code?: string }).code
        : undefined
    const group = code ? groupedByCode.get(code) : undefined
    if (!group || typeof option.id !== "string") {
      return []
    }
    return [
      {
        id: option.id,
        ...optionPayload(group),
      },
    ]
  })
  if (optionUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: optionUpdates,
    })
  }

  await applyGroupedPrices()

  const keepCodes = new Set(groupedByCode.keys())
  const retiredOptions = currentOptions.filter((option) => {
    if (option.provider_id !== SENDCLOUD_PROVIDER_ID) {
      return false
    }
    const code =
      option.type && typeof option.type === "object"
        ? (option.type as { code?: string }).code
        : undefined
    return !code || !keepCodes.has(code)
  })

  if (retiredOptions.length) {
    const usedIds = await usedShippingOptionIds(query)
    const toArchive = retiredOptions.filter(
      (option) => typeof option.id === "string" && usedIds.has(option.id)
    )
    const toDelete = retiredOptions.flatMap((option) =>
      typeof option.id === "string" && !usedIds.has(option.id) ? [option.id] : []
    )

    if (toArchive.length) {
      const archiveZoneId = await ensureArchiveZone(container, query, logger)
      for (const batch of chunks(toArchive, 50)) {
        await updateShippingOptionsWorkflow(container).run({
          input: batch.map((option) => ({
            id: option.id as string,
            service_zone_id: archiveZoneId,
            rules: groupedOptionRules(false),
          })),
        })
      }
      logger.info(`Archived ${toArchive.length} used Sendcloud shipping options`)
    }

    for (const batch of chunks(toDelete, 50)) {
      await deleteShippingOptionsWorkflow(container).run({
        input: { ids: batch },
      })
    }
    if (toDelete.length) {
      logger.info(`Deleted ${toDelete.length} unused Sendcloud shipping options`)
    }
  }

  const manualOptions = currentOptions.filter(
    (option) =>
      option.provider_id === "manual_manual" &&
      !isPickupAtShowCode(
        option.type && typeof option.type === "object"
          ? (option.type as { code?: string }).code
          : undefined
      ) &&
      !isPickupAtShowOption(
        (option.data ?? {}) as { pickup_at_show?: boolean | string | null }
      )
  )
  if (manualOptions.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: manualOptions.flatMap((option) =>
        typeof option.id === "string"
          ? [{ id: option.id, rules: storefrontRules(false) }]
          : []
      ),
    })
  }

  await ensureZeroShippingTax(container, logger)

  logger.info(
    `Sendcloud setup finished. Created ${toCreate.length} grouped shipping options.`
  )
}

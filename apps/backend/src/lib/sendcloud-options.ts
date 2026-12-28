import type { PackType } from "./product-shipping"
import {
  buildFlatShippingPrices,
  type FlatShippingPrice,
  type SendcloudPriceQuote,
} from "./sendcloud-prices"

export const ARCHIVED_SHIPPING_SET_NAME = "BARTEK archived shipping"
export const ARCHIVED_SHIPPING_ZONE_NAME = "Archived shipping"

const SENDCLOUD_ZONES = ["nederland", "europa", "wereld"] as const
const ZONE_PATTERN = SENDCLOUD_ZONES.join("|")
const LEGACY_CODE = new RegExp(
  `^sendcloud-(\\d+)-(${ZONE_PATTERN})-([a-z]{2})$`
)
const GROUPED_CODE = new RegExp(`^sendcloud-(\\d+)-(${ZONE_PATTERN})$`)

export type CountryQuote = {
  zoneName: string
  zoneId: string
  methodId: number
  methodName: string
  carrier: string
  packType: PackType
  country: string
  amount: number
  minWeightGrams?: number
  maxWeightGrams?: number
}

export type GroupedQuote = {
  zoneName: string
  zoneId: string
  methodId: number
  methodName: string
  carrier: string
  packType: PackType
  quotes: SendcloudPriceQuote[]
  minWeightGrams?: number
  maxWeightGrams?: number
}

export type ExistingShippingPrice = {
  amount?: number | string | null
  currency_code?: string | null
  price_rules?: Array<{
    attribute?: string | null
    value?: unknown
  }> | null
}

export type ExistingShippingOption = {
  id?: string | null
  name?: string | null
  provider_id?: string | null
  service_zone_id?: string | null
  service_zone?: { name?: string | null } | null
  data?: Record<string, unknown> | null
  type?: { code?: string | null } | null
  prices?: ExistingShippingPrice[] | null
  price_set?: { prices?: ExistingShippingPrice[] | null } | null
}

export type ShippingOptionRule = {
  attribute: string
  operator: "eq" | "gte" | "lte"
  value: string
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : null

const asString = (value: unknown) => {
  if (typeof value === "string" && value.trim()) {
    return value.trim()
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value)
  }
  return null
}

const asNumber = (value: unknown) => {
  const amount = typeof value === "number" ? value : Number(value)
  return Number.isFinite(amount) ? amount : null
}

const ruleValue = (value: unknown) =>
  String(value ?? "")
    .replace(/^"|"$/g, "")
    .trim()
    .toLowerCase()

const optionPrices = (option: ExistingShippingOption) =>
  option.prices?.length ? option.prices : option.price_set?.prices ?? []

const eurAmount = (price: ExistingShippingPrice) => {
  if ((price.currency_code ?? "eur").toLowerCase() !== "eur") {
    return null
  }
  const amount = asNumber(price.amount)
  return amount != null && amount > 0 ? amount : null
}

const destinationCountries = (data: Record<string, unknown> | null) => {
  const destinations = data?.destination_countries
  if (!Array.isArray(destinations)) {
    return []
  }
  return destinations.flatMap((country) => {
    if (typeof country === "string" && country.trim()) {
      return [country.trim().toUpperCase()]
    }
    const iso = asRecord(country)?.iso_2
    return typeof iso === "string" && iso.trim() ? [iso.trim().toUpperCase()] : []
  })
}

const packTypeFromData = (data: Record<string, unknown> | null): PackType | null => {
  const packType = asString(data?.pack_type)?.toLowerCase()
  return packType === "mailbox" || packType === "parcel" ? packType : null
}

const methodNameFromOption = (
  option: ExistingShippingOption,
  data: Record<string, unknown> | null
) => {
  const fromData = asString(data?.name)
  if (fromData) {
    return fromData
  }
  const name = option.name?.replace(/\s+\([^)]+\)\s*$/, "").trim()
  return name || null
}

export const groupedOptionTypeCode = (methodId: number, zoneName: string) =>
  `sendcloud-${methodId}-${zoneName.toLowerCase()}`

export const parseLegacySendcloudTypeCode = (code?: string | null) => {
  const match = code?.match(LEGACY_CODE)
  if (!match) {
    return null
  }
  return {
    methodId: Number(match[1]),
    zone: match[2],
    country: match[3],
  }
}

export const parseGroupedSendcloudTypeCode = (code?: string | null) => {
  const match = code?.match(GROUPED_CODE)
  if (!match) {
    return null
  }
  return {
    methodId: Number(match[1]),
    zone: match[2],
  }
}

export const isLegacySendcloudTypeCode = (code?: string | null) =>
  Boolean(parseLegacySendcloudTypeCode(code))

export const groupedOptionData = (group: GroupedQuote) => {
  const data: Record<string, unknown> = {
    id: String(group.methodId),
    name: group.methodName,
    carrier: group.carrier,
    pack_type: group.packType,
    // Keep a single NL contract match for plugin price calculation.
    countries: [{ iso_2: "NL" }],
    destination_countries: group.quotes.map((quote) => ({
      iso_2: quote.country.toUpperCase(),
    })),
  }
  if (group.packType === "mailbox") {
    if (group.minWeightGrams != null) {
      data.min_weight = group.minWeightGrams
    }
    if (group.maxWeightGrams != null) {
      data.max_weight = group.maxWeightGrams
    }
  }
  return data
}

export const groupedOptionRules = (
  enabled: boolean,
  group?: Pick<GroupedQuote, "packType" | "minWeightGrams" | "maxWeightGrams">
): ShippingOptionRule[] => {
  const rules: ShippingOptionRule[] = [
    {
      attribute: "enabled_in_store",
      value: enabled ? "true" : "false",
      operator: "eq",
    },
    { attribute: "is_return", value: "false", operator: "eq" },
  ]
  if (!group) {
    return rules
  }

  rules.push({
    attribute: "pack_type",
    operator: "eq",
    value: group.packType,
  })

  if (group.packType === "mailbox") {
    if (group.minWeightGrams != null) {
      rules.push({
        attribute: "cart_weight",
        operator: "gte",
        value: String(group.minWeightGrams),
      })
    }
    if (group.maxWeightGrams != null) {
      rules.push({
        attribute: "cart_weight",
        operator: "lte",
        value: String(group.maxWeightGrams),
      })
    }
  }

  return rules
}

export const groupedOptionPrices = (group: GroupedQuote): FlatShippingPrice[] =>
  buildFlatShippingPrices(group.quotes)

export const defaultGroupedOptionPrice = (group: GroupedQuote) => ({
  currency_code: "eur" as const,
  amount: Math.max(...group.quotes.map((quote) => quote.amount)),
})

// updateShippingOptionsWorkflow rewrites price rules into arrays, and the
// pricing module then rejects string country codes. Object-form rules keep
// `shipping_address.country_code` values as strings.
export const priceSetPricesFromFlat = (prices: FlatShippingPrice[]) =>
  prices.map((price) => ({
    currency_code: price.currency_code,
    amount: price.amount,
    ...(price.rules?.length
      ? {
          rules: Object.fromEntries(
            price.rules.map((rule) => [rule.attribute, rule.value])
          ),
        }
      : {}),
  }))

const quoteKey = (quote: Pick<CountryQuote, "zoneName" | "methodId" | "packType" | "country">) =>
  `${quote.zoneName.toLowerCase()}:${quote.methodId}:${quote.packType}:${quote.country.toUpperCase()}`

const baseQuoteFromOption = (
  option: ExistingShippingOption,
  methodId: number
): Omit<CountryQuote, "country" | "amount"> | null => {
  const data = asRecord(option.data)
  const packType = packTypeFromData(data)
  const zoneName = option.service_zone?.name
  const zoneId = option.service_zone_id
  const methodName = methodNameFromOption(option, data)
  const carrier = asString(data?.carrier)?.toLowerCase()
  if (!packType || !zoneName || !zoneId || !methodName || !carrier) {
    return null
  }

  const quote: Omit<CountryQuote, "country" | "amount"> = {
    zoneName,
    zoneId,
    methodId,
    methodName,
    carrier,
    packType,
  }
  if (packType === "mailbox") {
    const minWeight = asNumber(data?.min_weight)
    const maxWeight = asNumber(data?.max_weight)
    if (minWeight != null) {
      quote.minWeightGrams = minWeight
    }
    if (maxWeight != null) {
      quote.maxWeightGrams = maxWeight
    }
  }
  return quote
}

const quotesFromLegacyOption = (option: ExistingShippingOption): CountryQuote[] => {
  const parsed = parseLegacySendcloudTypeCode(option.type?.code)
  if (!parsed) {
    return []
  }
  const base = baseQuoteFromOption(option, parsed.methodId)
  const amount = optionPrices(option).flatMap((price) => {
    const value = eurAmount(price)
    return value == null ? [] : [value]
  })[0]
  if (!base || amount == null) {
    return []
  }
  return [
    {
      ...base,
      country: parsed.country.toUpperCase(),
      amount,
    },
  ]
}

const quotesFromGroupedOption = (option: ExistingShippingOption): CountryQuote[] => {
  const parsed = parseGroupedSendcloudTypeCode(option.type?.code)
  if (!parsed) {
    return []
  }
  const base = baseQuoteFromOption(option, parsed.methodId)
  if (!base) {
    return []
  }

  const ruled = optionPrices(option).flatMap((price) => {
    const amount = eurAmount(price)
    const country = (price.price_rules ?? []).flatMap((rule) =>
      rule.attribute === "shipping_address.country_code"
        ? [ruleValue(rule.value).toUpperCase()]
        : []
    )[0]
    if (amount == null || !country) {
      return []
    }
    return [{ ...base, country, amount }]
  })
  if (ruled.length) {
    return ruled
  }

  const destinations = destinationCountries(asRecord(option.data))
  const amount = optionPrices(option).flatMap((price) => {
    const value = eurAmount(price)
    return value == null || (price.price_rules ?? []).length ? [] : [value]
  })[0]
  if (destinations.length === 1 && amount != null) {
    return [{ ...base, country: destinations[0], amount }]
  }
  return []
}

export const quotesFromExistingOptions = (
  options: ExistingShippingOption[]
): CountryQuote[] => {
  const quotes = new Map<string, CountryQuote>()
  for (const option of options) {
    for (const quote of quotesFromGroupedOption(option)) {
      quotes.set(quoteKey(quote), quote)
    }
  }
  // Per-country amounts win when both the old and grouped rows still exist.
  for (const option of options) {
    for (const quote of quotesFromLegacyOption(option)) {
      quotes.set(quoteKey(quote), quote)
    }
  }
  return [...quotes.values()]
}

export const groupCountryQuotes = (quotes: CountryQuote[]): GroupedQuote[] => {
  const groups = new Map<string, GroupedQuote>()
  for (const quote of quotes) {
    const key = `${quote.zoneName.toLowerCase()}:${quote.methodId}:${quote.packType}`
    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, {
        zoneName: quote.zoneName,
        zoneId: quote.zoneId,
        methodId: quote.methodId,
        methodName: quote.methodName,
        carrier: quote.carrier,
        packType: quote.packType,
        quotes: [{ country: quote.country.toUpperCase(), amount: quote.amount }],
        minWeightGrams: quote.minWeightGrams,
        maxWeightGrams: quote.maxWeightGrams,
      })
      continue
    }
    if (
      !existing.quotes.some(
        (entry) => entry.country.toUpperCase() === quote.country.toUpperCase()
      )
    ) {
      existing.quotes.push({
        country: quote.country.toUpperCase(),
        amount: quote.amount,
      })
    }
  }

  return [...groups.values()].map((group) => ({
    ...group,
    quotes: [...group.quotes].sort((left, right) =>
      left.country.localeCompare(right.country)
    ),
  }))
}

export const missingConfiguredGroups = (
  quotes: CountryQuote[],
  configured: Array<{ zoneName: string; methodId: number; packType: PackType }>
) =>
  configured.filter(
    (group) =>
      !quotes.some(
        (quote) =>
          quote.zoneName === group.zoneName &&
          quote.methodId === group.methodId &&
          quote.packType === group.packType
      )
  )

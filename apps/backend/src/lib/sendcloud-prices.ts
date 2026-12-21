import { MedusaError } from "@medusajs/framework/utils"

export type SendcloudPriceQuote = {
  country: string
  amount: number
}

export type FlatShippingPrice = {
  currency_code: "eur"
  amount: number
  rules?: Array<{
    attribute: "shipping_address.country_code"
    operator: "eq"
    value: string
  }>
}

const SAMPLE_POSTAL_CODES: Record<string, string> = {
  AT: "1010",
  AU: "2000",
  BE: "1000",
  BG: "1000",
  BR: "01000-000",
  CA: "M5V2T6",
  CH: "8001",
  CY: "1010",
  CZ: "11000",
  DE: "10115",
  DK: "1050",
  EE: "10111",
  ES: "28001",
  FI: "00100",
  FR: "75001",
  GB: "SW1A1AA",
  GR: "10557",
  HR: "10000",
  HU: "1051",
  IE: "D02",
  IS: "101",
  IT: "00118",
  JP: "100-0001",
  KR: "04524",
  LT: "01100",
  LU: "1111",
  LV: "1050",
  MT: "VLT1110",
  MX: "01000",
  NL: "1012JS",
  NO: "0150",
  NZ: "6011",
  PL: "00-001",
  PT: "1100",
  RO: "010011",
  SE: "11120",
  SG: "018956",
  SI: "1000",
  SK: "81101",
  TR: "34000",
  US: "10001",
  ZA: "8001",
}

const sendcloudBaseUrl = () =>
  (process.env.SENDCLOUD_BASE_URL || "https://panel.sendcloud.sc/api/v2").replace(
    /\/$/,
    ""
  )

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

const sendcloudGet = async <T>(path: string) => {
  const response = await fetch(`${sendcloudBaseUrl()}${path}`, {
    headers: {
      Authorization: sendcloudAuthHeader(),
      Accept: "application/json",
    },
  })
  const text = await response.text()
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Sendcloud ${path} returned ${response.status}`
    )
  }
  return (text ? JSON.parse(text) : null) as T
}

export const samplePostalCode = (countryCode: string) =>
  SAMPLE_POSTAL_CODES[countryCode.toUpperCase()] ?? "1000"

export const mailboxQuoteWeightGrams = (
  minWeightKg?: string | number | null,
  maxWeightKg?: string | number | null
) => {
  const minGrams =
    minWeightKg == null || minWeightKg === ""
      ? 1
      : Math.max(1, Math.round(Number(minWeightKg) * 1000))
  const maxGrams =
    maxWeightKg == null || maxWeightKg === ""
      ? minGrams + 50
      : Math.max(minGrams, Math.round(Number(maxWeightKg) * 1000))
  const midpoint = Math.round((minGrams + maxGrams) / 2)
  return Math.max(minGrams, Math.min(midpoint, Math.max(minGrams, maxGrams - 1)))
}

export const buildFlatShippingPrices = (
  quotes: SendcloudPriceQuote[]
): FlatShippingPrice[] => {
  const unique = new Map<string, number>()
  for (const quote of quotes) {
    unique.set(quote.country.toLowerCase(), quote.amount)
  }
  const entries = [...unique.entries()]
  if (!entries.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Cannot build flat shipping prices without Sendcloud quotes"
    )
  }
  if (entries.length === 1) {
    return [{ currency_code: "eur", amount: entries[0][1] }]
  }

  const defaultAmount = Math.max(...entries.map(([, amount]) => amount))
  return [
    { currency_code: "eur", amount: defaultAmount },
    ...entries.map(([country, amount]) => ({
      currency_code: "eur" as const,
      amount,
      rules: [
        {
          attribute: "shipping_address.country_code" as const,
          operator: "eq" as const,
          value: country,
        },
      ],
    })),
  ]
}

export const resolveSendcloudPricingContext = async () => {
  const [addresses, contracts] = await Promise.all([
    sendcloudGet<{
      sender_addresses?: Array<{
        country?: string
        postal_code?: string
      }>
    }>("/user/addresses/sender"),
    sendcloudGet<{
      contracts?: Array<{
        id?: number
        country?: string
        is_active?: boolean
        carrier?: { code?: string }
      }>
    }>("/contracts"),
  ])

  const sender = addresses.sender_addresses?.[0]
  const contract = (contracts.contracts ?? []).find(
    (item) =>
      item.is_active &&
      item.carrier?.code === "postnl" &&
      item.country === "NL" &&
      item.id
  )
  if (!sender?.country || !sender.postal_code || !contract?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Sendcloud sender address or PostNL NL contract was not found"
    )
  }

  return {
    fromCountry: sender.country.toUpperCase(),
    fromPostal: sender.postal_code.replace(/\s+/g, ""),
    contractId: contract.id,
  }
}

export const fetchSendcloudPrice = async ({
  methodId,
  toCountry,
  grams,
  fromCountry,
  fromPostal,
  contractId,
}: {
  methodId: number
  toCountry: string
  grams: number
  fromCountry: string
  fromPostal: string
  contractId: number
}) => {
  const params = new URLSearchParams({
    shipping_method_id: String(methodId),
    from_country: fromCountry,
    to_country: toCountry.toUpperCase(),
    weight: String(grams),
    weight_unit: "gram",
    contract: String(contractId),
    from_postal_code: fromPostal,
    to_postal_code: samplePostalCode(toCountry),
  })
  const body = await sendcloudGet<
    Array<{ price?: string | number | null }> | { price?: string | number | null }
  >(`/shipping-price?${params}`)
  const row = Array.isArray(body) ? body[0] : body
  const amount = Number(row?.price)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

export const mapWithConcurrency = async <T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>
) => {
  const results: R[] = []
  for (let index = 0; index < items.length; index += limit) {
    const batch = items.slice(index, index + limit)
    results.push(...(await Promise.all(batch.map(mapper))))
  }
  return results
}

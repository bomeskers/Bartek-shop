export type PackType = "mailbox" | "parcel"

export const PRODUCT_SHIPPING: Record<
  string,
  {
    weight: number
    origin_country: string
    hs_code: string
    pack_type: PackType
  }
> = {
  "bartek-lighter": {
    weight: 0.015,
    origin_country: "nl",
    hs_code: "9613100000",
    pack_type: "mailbox",
  },
  "bartek-t-shirt": {
    weight: 0.176,
    origin_country: "nl",
    hs_code: "6109100010",
    pack_type: "mailbox",
  },
  "bartek-t-shirt-copy": {
    weight: 0.176,
    origin_country: "nl",
    hs_code: "6109100010",
    pack_type: "mailbox",
  },
  "bartek-bartek-12-vinyl": {
    weight: 0.194,
    origin_country: "nl",
    hs_code: "8523809000",
    pack_type: "parcel",
  },
  "bartek-sunken-eyes-summertime-7-vinyl": {
    weight: 0.08,
    origin_country: "nl",
    hs_code: "8523809000",
    pack_type: "mailbox",
  },
  "beach-ep-cassette": {
    weight: 0.08,
    origin_country: "nl",
    hs_code: "8523291900",
    pack_type: "mailbox",
  },
}

const GRAMS_PER_KG = 1000

const numericWeightValue = (value: number | string | null | undefined) => {
  if (value == null || value === "") {
    return null
  }
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

// Catalog weights are kilograms. Values of 1 or more are legacy gram weights.
export const catalogWeightKg = (
  weight: number | string | null | undefined
) => {
  const amount = numericWeightValue(weight)
  if (amount == null || amount <= 0) {
    return null
  }
  const kg = amount >= 1 ? amount / GRAMS_PER_KG : amount
  return Math.round(kg * GRAMS_PER_KG) / GRAMS_PER_KG
}

export const catalogWeightGrams = (
  weight: number | string | null | undefined
) => {
  const kg = catalogWeightKg(weight)
  return kg == null ? 0 : Math.round(kg * GRAMS_PER_KG)
}

export const STOCK_LOCATION_ADDRESS = {
  address_1: "Spadinalaan 67",
  postal_code: "1031KB",
  city: "Amsterdam",
  country_code: "nl",
}

const TSHIRT_HANDLES = new Set(["bartek-t-shirt", "bartek-t-shirt-copy"])
const CASSETTE_HANDLE = "beach-ep-cassette"
const VINYL_7_HANDLE = "bartek-sunken-eyes-summertime-7-vinyl"
const LIGHTER_HANDLE = "bartek-lighter"

export type PackItem = {
  quantity?: number | null
  product_handle?: string | null
  product?: {
    handle?: string | null
    weight?: number | null
  } | null
  variant?: {
    weight?: number | null
    product?: {
      handle?: string | null
      weight?: number | null
    } | null
  } | null
}

export type ShippingOptionPackData = {
  pack_type?: PackType | string | null
  carrier?: string | null
  min_weight?: number | string | null
  max_weight?: number | string | null
  destination_countries?: Array<{ iso_2?: string | null } | string> | null
  pickup_at_show?: boolean | string | null
}

const INTERNATIONAL_MAILBOX_COUNTRIES = new Set(
  "AD,AE,AF,AG,AI,AL,AM,AO,AQ,AR,AS,AT,AU,AW,AX,AZ,BA,BB,BD,BF,BG,BH,BI,BJ,BL,BM,BN,BO,BQ,BR,BS,BT,BV,BW,BY,BZ,CA,CC,CD,CF,CG,CH,CI,CK,CL,CM,CN,CO,CR,CU,CV,CW,CX,CY,CZ,DE,DJ,DK,DM,DO,DZ,EC,EE,EG,EH,ER,ES,ET,FI,FJ,FK,FM,FO,FR,GA,GB,GD,GE,GF,GG,GH,GI,GL,GM,GN,GP,GQ,GR,GS,GT,GU,GW,GY,HK,HM,HN,HR,HT,HU,IC,ID,IE,IL,IM,IN,IO,IQ,IR,IS,IT,JE,JM,JO,JP,KE,KG,KH,KM,KN,KP,KR,KW,KY,KZ,LA,LB,LC,LI,LK,LR,LS,LT,LU,LV,LY,MA,MC,MD,ME,MF,MG,MH,MK,ML,MM,MN,MO,MP,MQ,MS,MT,MU,MV,MW,MX,MY,MZ,NA,NC,NE,NF,NG,NI,NO,NP,NR,NU,NZ,OM,PA,PE,PF,PG,PH,PK,PL,PM,PN,PR,PS,PT,PW,PY,QA,RE,RO,RS,RU,RW,SA,SB,SC,SD,SE,SG,SH,SI,SJ,SK,SL,SM,SN,SO,SR,SS,ST,SV,SX,SY,SZ,TC,TD,TF,TG,TH,TJ,TK,TL,TM,TN,TO,TR,TV,TW,TZ,UA,UG,UM,UY,UZ,VA,VC,VE,VG,VI,VN,VU,WF,WS,XK,YE,YT,ZA,ZM,ZW".split(
    ","
  )
)

// Sendcloud returns no mailbox rate for these shop destinations.
const MAILBOX_UNSUPPORTED_COUNTRIES = new Set(["BE", "US"])

const itemHandle = (item: PackItem) =>
  item.product_handle ??
  item.product?.handle ??
  item.variant?.product?.handle ??
  null

const itemWeightKg = (item: PackItem) => {
  const handle = itemHandle(item)
  if (handle && PRODUCT_SHIPPING[handle]) {
    return PRODUCT_SHIPPING[handle].weight
  }
  return (
    catalogWeightKg(
      item.variant?.weight ??
        item.product?.weight ??
        item.variant?.product?.weight
    ) ?? 0
  )
}

const itemQuantity = (item: PackItem) => Math.max(0, Number(item.quantity ?? 0))

export const cartWeightKg = (items: PackItem[] | null | undefined) =>
  (items ?? []).reduce(
    (total, item) => total + itemWeightKg(item) * itemQuantity(item),
    0
  )

export const cartWeightGrams = (items: PackItem[] | null | undefined) =>
  Math.round(cartWeightKg(items) * GRAMS_PER_KG)

export const effectivePackType = (
  items: PackItem[] | null | undefined,
  countryCode?: string | null
): PackType => {
  const packType = cartPackType(items)
  if (packType === "mailbox" && countrySupportsMailbox(countryCode)) {
    return "mailbox"
  }
  return "parcel"
}

export const shippingOptionsContextFromCart = (
  items: PackItem[] | null | undefined,
  countryCode?: string | null
) => ({
  country_code: countryCode?.toLowerCase() ?? "",
  pack_type: effectivePackType(items, countryCode),
  cart_weight: cartWeightGrams(items),
})

export const cartPackType = (
  items: PackItem[] | null | undefined
): PackType => {
  const cartItems = items ?? []
  if (!cartItems.length) {
    return "parcel"
  }

  let tshirtQty = 0
  let cassetteQty = 0
  let vinyl7Qty = 0

  for (const item of cartItems) {
    const handle = itemHandle(item)
    const quantity = itemQuantity(item)
    if (!handle || !quantity) {
      return "parcel"
    }
    if (handle === LIGHTER_HANDLE) {
      continue
    }
    if (TSHIRT_HANDLES.has(handle)) {
      tshirtQty += quantity
      continue
    }
    if (handle === CASSETTE_HANDLE) {
      cassetteQty += quantity
      continue
    }
    if (handle === VINYL_7_HANDLE) {
      vinyl7Qty += quantity
      continue
    }
    return "parcel"
  }

  if (tshirtQty > 1 || cassetteQty > 1 || vinyl7Qty > 1) {
    return "parcel"
  }

  return "mailbox"
}

const numericWeight = (value: number | string | null | undefined) => {
  if (value == null || value === "") {
    return null
  }
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

export const optionPackType = (
  data: ShippingOptionPackData | null | undefined
): PackType => (data?.pack_type === "mailbox" ? "mailbox" : "parcel")

export const isPickupAtShowOption = (
  data: ShippingOptionPackData | null | undefined
) => data?.pickup_at_show === true || data?.pickup_at_show === "true"

const destinationCodes = (
  data: ShippingOptionPackData | null | undefined
) =>
  (data?.destination_countries ?? []).flatMap((country) => {
    const code = typeof country === "string" ? country : country?.iso_2
    return code ? [code.toLowerCase()] : []
  })

export const countrySupportsMailbox = (countryCode?: string | null) => {
  const code = countryCode?.toUpperCase()
  if (!code) {
    return true
  }
  if (MAILBOX_UNSUPPORTED_COUNTRIES.has(code)) {
    return false
  }
  return code === "NL" || INTERNATIONAL_MAILBOX_COUNTRIES.has(code)
}

const destinationFits = (
  data: ShippingOptionPackData | null | undefined,
  countryCode?: string | null
) => {
  const destinations = destinationCodes(data)
  const country = countryCode?.toLowerCase()
  if (country && destinations.length && !destinations.includes(country)) {
    return false
  }
  return true
}

const carrierFits = (data: ShippingOptionPackData | null | undefined) => {
  const carrier = data?.carrier?.toLowerCase()
  return !carrier || carrier === "postnl"
}

const mailboxOptionFits = (
  data: ShippingOptionPackData | null | undefined,
  items: PackItem[] | null | undefined,
  countryCode?: string | null
) => {
  if (optionPackType(data) !== "mailbox" || cartPackType(items) !== "mailbox") {
    return false
  }
  const weight = cartWeightGrams(items)
  const minWeight = numericWeight(data?.min_weight)
  const maxWeight = numericWeight(data?.max_weight)
  if (minWeight != null && weight < minWeight) {
    return false
  }
  if (maxWeight != null && weight > maxWeight) {
    return false
  }
  return (
    destinationFits(data, countryCode) &&
    countrySupportsMailbox(countryCode) &&
    carrierFits(data)
  )
}

const parcelOptionFits = (
  data: ShippingOptionPackData | null | undefined,
  countryCode?: string | null
) =>
  optionPackType(data) === "parcel" &&
  destinationFits(data, countryCode) &&
  carrierFits(data)

export const optionMatchesCart = (
  data: ShippingOptionPackData | null | undefined,
  items: PackItem[] | null | undefined,
  countryCode?: string | null
) => {
  if (isPickupAtShowOption(data)) {
    return true
  }
  const packType = cartPackType(items)
  const wantsMailbox = packType === "mailbox" && countrySupportsMailbox(countryCode)
  if (wantsMailbox) {
    return mailboxOptionFits(data, items, countryCode)
  }
  return parcelOptionFits(data, countryCode)
}

export const filterOptionsForCart = <T extends { data?: ShippingOptionPackData | null }>(
  options: T[],
  items: PackItem[] | null | undefined,
  countryCode?: string | null
) => {
  const pickup = options.filter((option) => isPickupAtShowOption(option.data))
  const rest = options.filter((option) => !isPickupAtShowOption(option.data))
  const mailbox = rest.filter((option) =>
    mailboxOptionFits(option.data, items, countryCode)
  )
  if (cartPackType(items) === "mailbox" && mailbox.length) {
    return [...mailbox, ...pickup]
  }
  return [
    ...rest.filter((option) => parcelOptionFits(option.data, countryCode)),
    ...pickup,
  ]
}

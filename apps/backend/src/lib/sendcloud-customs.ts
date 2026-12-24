import { MedusaError } from "@medusajs/framework/utils"
import { PRODUCT_SHIPPING } from "./product-shipping"

export const ORIGIN_COUNTRY = "NL"
export const CUSTOMS_SHIPMENT_TYPE = "commercial_goods"
export const CUSTOMS_EXPORT_TYPE = "private"

const EU_COUNTRIES = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
])

const STATE_REQUIRED_COUNTRIES = new Set(["US", "CA", "AU", "IT", "VN"])

const US_STATE_NAMES: Record<string, string> = {
  ALABAMA: "AL",
  ALASKA: "AK",
  ARIZONA: "AZ",
  ARKANSAS: "AR",
  CALIFORNIA: "CA",
  COLORADO: "CO",
  CONNECTICUT: "CT",
  DELAWARE: "DE",
  "DISTRICT OF COLUMBIA": "DC",
  FLORIDA: "FL",
  GEORGIA: "GA",
  HAWAII: "HI",
  IDAHO: "ID",
  ILLINOIS: "IL",
  INDIANA: "IN",
  IOWA: "IA",
  KANSAS: "KS",
  KENTUCKY: "KY",
  LOUISIANA: "LA",
  MAINE: "ME",
  MARYLAND: "MD",
  MASSACHUSETTS: "MA",
  MICHIGAN: "MI",
  MINNESOTA: "MN",
  MISSISSIPPI: "MS",
  MISSOURI: "MO",
  MONTANA: "MT",
  NEBRASKA: "NE",
  NEVADA: "NV",
  "NEW HAMPSHIRE": "NH",
  "NEW JERSEY": "NJ",
  "NEW MEXICO": "NM",
  "NEW YORK": "NY",
  "NORTH CAROLINA": "NC",
  "NORTH DAKOTA": "ND",
  OHIO: "OH",
  OKLAHOMA: "OK",
  OREGON: "OR",
  PENNSYLVANIA: "PA",
  "RHODE ISLAND": "RI",
  "SOUTH CAROLINA": "SC",
  "SOUTH DAKOTA": "SD",
  TENNESSEE: "TN",
  TEXAS: "TX",
  UTAH: "UT",
  VERMONT: "VT",
  VIRGINIA: "VA",
  WASHINGTON: "WA",
  "WEST VIRGINIA": "WV",
  WISCONSIN: "WI",
  WYOMING: "WY",
}

export type CustomsLineItem = {
  name?: string | null
  title?: string | null
  quantity?: number | null
  unit_price?: number | string | null
  product_handle?: string | null
  variant_sku?: string | null
  hs_code?: string | null
  weight?: number | string | null
  origin_country?: string | null
  variant?: {
    sku?: string | null
    hs_code?: string | null
    weight?: number | string | null
    origin_country?: string | null
    product?: {
      handle?: string | null
      hs_code?: string | null
      weight?: number | string | null
      origin_country?: string | null
    } | null
  } | null
  product?: {
    handle?: string | null
    hs_code?: string | null
    weight?: number | string | null
    origin_country?: string | null
  } | null
}

export type CustomsOrder = {
  id?: string | null
  display_id?: string | number | null
  shipping_address?: {
    country_code?: string | null
    province?: string | null
  } | null
  items?: CustomsLineItem[] | null
}

export type ParcelCustomsItem = {
  description?: string
  quantity?: number
  value?: number
  product_id?: string
  weight?: number
  hs_code?: string | null
  origin_country?: string | null
}

export type SendcloudOrderItem = {
  name: string
  quantity: number
  sku?: string
  hs_code?: string
  country_of_origin?: string
  measurement?: {
    weight: {
      value: number
      unit: "kg"
    }
  }
  unit_price?: {
    value: number
    currency: string
  }
  total_price: {
    value: number
    currency: string
  }
}

const countryCode = (value?: string | null) =>
  value?.trim().toUpperCase() ?? ""

export const isEuCountry = (value?: string | null) =>
  EU_COUNTRIES.has(countryCode(value))

export const countryRequiresState = (value?: string | null) =>
  STATE_REQUIRED_COUNTRIES.has(countryCode(value))

export const invoiceNumberFromOrder = (
  displayId?: string | number | null,
  orderId?: string | null
) => {
  if (displayId != null && String(displayId).trim()) {
    return String(displayId).trim()
  }
  return orderId?.trim() || ""
}

const numeric = (value: number | string | null | undefined) => {
  if (value == null || value === "") {
    return null
  }
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

const roundKg = (value: number) => Math.round(value * 1000) / 1000

export const weightKgFromGrams = (grams: number | string | null | undefined) => {
  const amount = numeric(grams)
  if (amount == null || amount <= 0) {
    return null
  }
  return roundKg(amount / 1000)
}

export const normalizeStateProvinceCode = (
  country?: string | null,
  province?: string | null
) => {
  const countryIso = countryCode(country)
  const raw = province?.trim() ?? ""
  if (!countryIso || !raw) {
    return null
  }

  const upper = raw.toUpperCase()
  const prefixed = upper.match(/^([A-Z]{2})-([A-Z0-9]{1,3})$/)
  if (prefixed) {
    return `${prefixed[1]}-${prefixed[2]}`
  }

  if (countryIso === "US") {
    const named = US_STATE_NAMES[upper]
    if (named) {
      return `US-${named}`
    }
  }

  if (/^[A-Z0-9]{1,3}$/.test(upper)) {
    return `${countryIso}-${upper}`
  }

  return null
}

export const requireStateProvinceCode = (
  country?: string | null,
  province?: string | null
) => {
  const normalized = normalizeStateProvinceCode(country, province)
  if (countryRequiresState(country) && !normalized) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A state or province is required for this destination"
    )
  }
  return normalized
}

const catalogForHandle = (handle?: string | null) =>
  handle ? PRODUCT_SHIPPING[handle] : undefined

const itemHandle = (item: CustomsLineItem) =>
  item.product_handle ??
  item.product?.handle ??
  item.variant?.product?.handle ??
  null

export const hsCodeForItem = (item: CustomsLineItem) => {
  const fromCatalog = catalogForHandle(itemHandle(item))?.hs_code
  const code =
    item.hs_code ||
    item.variant?.hs_code ||
    item.variant?.product?.hs_code ||
    item.product?.hs_code ||
    fromCatalog ||
    ""
  return code.trim()
}

export const weightKgForItem = (
  item: CustomsLineItem,
  parcelItem?: ParcelCustomsItem
) => {
  const grams =
    numeric(item.weight) ??
    numeric(item.variant?.weight) ??
    numeric(item.variant?.product?.weight) ??
    numeric(item.product?.weight) ??
    catalogForHandle(itemHandle(item))?.weight ??
    null
  if (grams != null && grams > 0) {
    return weightKgFromGrams(grams)
  }
  const parcelKg = numeric(parcelItem?.weight)
  if (parcelKg != null && parcelKg > 0) {
    return roundKg(parcelKg)
  }
  return null
}

const itemName = (item: CustomsLineItem, fallback?: string) =>
  item.name?.trim() ||
  item.title?.trim() ||
  fallback?.trim() ||
  "Item"

export const customsDetailsForOrder = (order: CustomsOrder) => ({
  commercial_invoice_number: invoiceNumberFromOrder(order.display_id, order.id),
  shipment_type: CUSTOMS_SHIPMENT_TYPE,
  export_type: CUSTOMS_EXPORT_TYPE,
})

const requireCustomsItemFields = (
  item: SendcloudOrderItem,
  country?: string | null
) => {
  if (isEuCountry(country)) {
    return
  }
  if (!item.hs_code) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `HS code is required for ${item.name}`
    )
  }
  if (!item.measurement?.weight.value) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unit weight is required for ${item.name}`
    )
  }
}

export const sendcloudItemsFromParcel = ({
  parcelItems,
  orderItems,
  country,
}: {
  parcelItems?: ParcelCustomsItem[] | null
  orderItems?: CustomsLineItem[] | null
  country?: string | null
}): SendcloudOrderItem[] => {
  const sourceItems: CustomsLineItem[] = orderItems?.length
    ? orderItems
    : (parcelItems ?? []).map((item) => ({
        name: item.description,
        quantity: item.quantity,
        unit_price: item.value,
        hs_code: item.hs_code,
        weight: item.weight != null ? item.weight * 1000 : null,
        origin_country: item.origin_country,
      }))

  return sourceItems.map((item, index) => {
    const parcelItem = parcelItems?.[index]
    const quantity = Math.max(
      1,
      Number(item.quantity ?? parcelItem?.quantity ?? 1)
    )
    const unitPrice = Number(item.unit_price ?? parcelItem?.value ?? 0)
    const name = parcelItem?.description?.trim() || itemName(item)
    const sendcloudItem: SendcloudOrderItem = {
      name,
      quantity,
      sku: item.variant_sku || item.variant?.sku || parcelItem?.product_id,
      total_price: {
        value: unitPrice * quantity,
        currency: "EUR",
      },
    }

    if (!isEuCountry(country)) {
      const hsCode = hsCodeForItem({
        ...item,
        hs_code: item.hs_code || parcelItem?.hs_code,
      })
      const weightKg = weightKgForItem(item, parcelItem)
      sendcloudItem.hs_code = hsCode
      sendcloudItem.country_of_origin = ORIGIN_COUNTRY
      sendcloudItem.unit_price = { value: unitPrice, currency: "EUR" }
      if (weightKg != null) {
        sendcloudItem.measurement = {
          weight: { value: weightKg, unit: "kg" },
        }
      }
    }

    requireCustomsItemFields(sendcloudItem, country)
    return sendcloudItem
  })
}

export const sendcloudCustomsPayload = ({
  order,
  parcelItems,
  country,
  province,
}: {
  order: CustomsOrder
  parcelItems?: ParcelCustomsItem[] | null
  country?: string | null
  province?: string | null
}) => {
  const destination =
    country ?? order.shipping_address?.country_code ?? null
  const state = requireStateProvinceCode(
    destination,
    province ?? order.shipping_address?.province
  )
  const items = sendcloudItemsFromParcel({
    parcelItems,
    orderItems: order.items,
    country: destination,
  })

  return {
    country: destination,
    state_province_code: state,
    items,
    customs_details: isEuCountry(destination)
      ? null
      : customsDetailsForOrder(order),
  }
}

export const ORDER_CUSTOMS_FIELDS = [
  "id",
  "display_id",
  "shipping_address.country_code",
  "shipping_address.province",
  "items.title",
  "items.quantity",
  "items.unit_price",
  "items.product_handle",
  "items.variant_sku",
  "items.variant.sku",
  "items.variant.hs_code",
  "items.variant.weight",
  "items.variant.origin_country",
  "items.variant.product.handle",
  "items.variant.product.hs_code",
  "items.variant.product.weight",
  "items.variant.product.origin_country",
  "items.product.handle",
  "items.product.hs_code",
  "items.product.weight",
  "items.product.origin_country",
]

export const sendcloudOrderPatchFromCustoms = ({
  sendcloudOrder,
  customs,
}: {
  sendcloudOrder: Record<string, unknown>
  customs: ReturnType<typeof sendcloudCustomsPayload>
}) => {
  const details =
    sendcloudOrder.order_details &&
    typeof sendcloudOrder.order_details === "object"
      ? (sendcloudOrder.order_details as { order_items?: Array<{ name?: string }> })
      : null
  const existingItems = details?.order_items ?? []
  const orderItems = customs.items.map((item, index) => ({
    ...item,
    name: existingItems[index]?.name || item.name,
  }))

  return {
    shipping_address: {
      ...(customs.state_province_code
        ? { state_province_code: customs.state_province_code }
        : {}),
    },
    order_details: {
      order_items: orderItems,
    },
    ...(customs.customs_details
      ? { customs_details: customs.customs_details }
      : {}),
  }
}

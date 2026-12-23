export type AnalyticsItem = {
  item_id: string
  item_name: string
  item_variant?: string
  item_brand?: string
  price?: number
  quantity?: number
  index?: number
}

export type EcommercePayload = {
  currency?: string
  value?: number
  transaction_id?: string
  shipping?: number
  tax?: number
  coupon?: string
  payment_type?: string
  shipping_tier?: string
  item_list_id?: string
  item_list_name?: string
  items: AnalyticsItem[]
}

type DataLayerEvent = {
  event?: string
  ecommerce?: EcommercePayload | null
  [key: string]: unknown
}

declare global {
  interface Window {
    dataLayer?: DataLayerEvent[]
  }
}

const CURRENCY_FALLBACK = "EUR"

export const normalizeCurrency = (currency?: string | null) =>
  (currency || CURRENCY_FALLBACK).toUpperCase()

export const pushDataLayer = (payload: DataLayerEvent) => {
  if (typeof window === "undefined") {
    return
  }

  window.dataLayer = window.dataLayer || []
  window.dataLayer.push(payload)
}

export const pushEcommerceEvent = (
  event: string,
  ecommerce: EcommercePayload,
  extra?: Record<string, unknown>
) => {
  pushDataLayer({ ecommerce: null })
  pushDataLayer({
    event,
    ecommerce: {
      ...ecommerce,
      currency: ecommerce.currency
        ? normalizeCurrency(ecommerce.currency)
        : ecommerce.currency,
    },
    ...extra,
  })
}

export const pushPageView = (path: string) => {
  pushDataLayer({
    event: "page_view",
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  })
}

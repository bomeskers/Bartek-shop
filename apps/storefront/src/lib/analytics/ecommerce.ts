import {
  AnalyticsItem,
  normalizeCurrency,
  pushEcommerceEvent,
} from "@lib/analytics/data-layer"
import { HttpTypes } from "@medusajs/types"

const ITEM_BRAND = "BARTEK"

export const cartItems = (
  items?: HttpTypes.StoreCartLineItem[] | HttpTypes.StoreOrderLineItem[] | null
): AnalyticsItem[] =>
  (items ?? []).map((item, index) => ({
    item_id: item.variant_id || item.product_id || item.id,
    item_name: item.product_title || item.title || "Item",
    item_variant: item.variant_title || item.variant?.title || undefined,
    item_brand: ITEM_BRAND,
    price: item.unit_price ?? undefined,
    quantity: item.quantity,
    index,
  }))

export const cartValue = (
  cart?: {
    item_total?: number | null
    total?: number | null
  } | null
) => cart?.item_total ?? cart?.total ?? 0

export const cartCurrency = (
  cart?: { currency_code?: string | null } | null
) => normalizeCurrency(cart?.currency_code)

const couponCode = (entity?: {
  promotions?: { code?: string | null }[] | null
} | null) => entity?.promotions?.[0]?.code ?? undefined

export const trackViewItemList = (
  items: AnalyticsItem[],
  listId = "merch",
  listName = "Merch"
) => {
  if (!items.length) {
    return
  }

  pushEcommerceEvent("view_item_list", {
    item_list_id: listId,
    item_list_name: listName,
    items,
  })
}

export const trackSelectItem = (
  item: AnalyticsItem,
  listId = "merch",
  listName = "Merch"
) => {
  pushEcommerceEvent("select_item", {
    item_list_id: listId,
    item_list_name: listName,
    items: [item],
  })
}

export const trackViewItem = (
  item: AnalyticsItem,
  currency: string,
  value?: number
) => {
  pushEcommerceEvent("view_item", {
    currency,
    value: value ?? item.price ?? 0,
    items: [item],
  })
}

export const trackAddToCart = (
  item: AnalyticsItem,
  currency: string
) => {
  const quantity = item.quantity ?? 1
  pushEcommerceEvent("add_to_cart", {
    currency,
    value: (item.price ?? 0) * quantity,
    items: [{ ...item, quantity }],
  })
}

export const trackRemoveFromCart = (
  item: AnalyticsItem,
  currency: string
) => {
  const quantity = item.quantity ?? 1
  pushEcommerceEvent("remove_from_cart", {
    currency,
    value: (item.price ?? 0) * quantity,
    items: [{ ...item, quantity }],
  })
}

export const trackViewCart = (cart: HttpTypes.StoreCart) => {
  pushEcommerceEvent("view_cart", {
    currency: cartCurrency(cart),
    value: cartValue(cart),
    items: cartItems(cart.items),
  })
}

export const trackBeginCheckout = (cart: HttpTypes.StoreCart) => {
  pushEcommerceEvent("begin_checkout", {
    currency: cartCurrency(cart),
    value: cartValue(cart),
    coupon: couponCode(cart as { promotions?: { code?: string | null }[] | null }),
    items: cartItems(cart.items),
  })
}

export const trackAddShippingInfo = (
  cart: HttpTypes.StoreCart,
  shippingTier?: string
) => {
  pushEcommerceEvent("add_shipping_info", {
    currency: cartCurrency(cart),
    value: cartValue(cart),
    coupon: couponCode(cart as { promotions?: { code?: string | null }[] | null }),
    shipping_tier: shippingTier,
    items: cartItems(cart.items),
  })
}

export const trackAddPaymentInfo = (
  cart: HttpTypes.StoreCart,
  paymentType?: string
) => {
  pushEcommerceEvent("add_payment_info", {
    currency: cartCurrency(cart),
    value: cartValue(cart),
    coupon: couponCode(cart as { promotions?: { code?: string | null }[] | null }),
    payment_type: paymentType,
    items: cartItems(cart.items),
  })
}

export const trackPurchase = (order: HttpTypes.StoreOrder) => {
  pushEcommerceEvent("purchase", {
    transaction_id: order.id,
    currency: cartCurrency(order),
    value: order.total ?? 0,
    shipping: order.shipping_total ?? 0,
    tax: order.tax_total ?? 0,
    coupon: couponCode(order as { promotions?: { code?: string | null }[] | null }),
    items: cartItems(order.items),
  })
}

export const lineItemToAnalytics = (
  item: HttpTypes.StoreCartLineItem,
  quantity = item.quantity
): AnalyticsItem => ({
  item_id: item.variant_id || item.product_id || item.id,
  item_name: item.product_title || item.title || "Item",
  item_variant: item.variant_title || item.variant?.title || undefined,
  item_brand: ITEM_BRAND,
  price: item.unit_price ?? undefined,
  quantity,
})

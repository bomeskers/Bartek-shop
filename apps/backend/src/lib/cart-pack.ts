import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  cartPackType,
  optionMatchesCart,
  type PackItem,
  type ShippingOptionPackData,
} from "./product-shipping"

type Query = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, unknown>> }>
}

export type CartPackContext = {
  id: string
  items: PackItem[]
  pack_type: ReturnType<typeof cartPackType>
  country_code?: string | null
  shipping_methods: Array<{
    id: string
    shipping_option_id?: string | null
    data?: ShippingOptionPackData | null
  }>
}

export type LoadedCartPackSource = {
  id?: string | null
  items?: PackItem[] | null
  shipping_address?: { country_code?: string | null } | null
}

const itemHandle = (item: PackItem) =>
  item.product_handle ??
  item.product?.handle ??
  item.variant?.product?.handle ??
  null

export const cartItemsHavePackHandles = (
  items: PackItem[] | null | undefined
) =>
  (items ?? []).every((item) => {
    const quantity = Math.max(0, Number(item.quantity ?? 0))
    if (!quantity) {
      return true
    }
    return Boolean(itemHandle(item))
  })

export const resolveCartPackSource = async (
  container: MedusaContainer,
  cart: LoadedCartPackSource | null | undefined
): Promise<Pick<CartPackContext, "items" | "country_code"> | null> => {
  if (cart?.items && cartItemsHavePackHandles(cart.items)) {
    return {
      items: cart.items,
      country_code: cart.shipping_address?.country_code ?? null,
    }
  }
  if (!cart?.id) {
    return null
  }
  const loaded = await loadCartPackContext(container, cart.id)
  if (!loaded) {
    return null
  }
  return {
    items: loaded.items,
    country_code: loaded.country_code,
  }
}

export const loadCartPackContext = async (
  container: MedusaContainer,
  cartId: string
): Promise<CartPackContext | null> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "items.quantity",
      "items.product_handle",
      "items.product.handle",
      "items.product.weight",
      "items.variant.weight",
      "items.variant.product.handle",
      "items.variant.product.weight",
      "shipping_address.country_code",
      "shipping_methods.id",
      "shipping_methods.shipping_option_id",
      "shipping_methods.data",
    ],
    filters: { id: cartId },
  })
  const cart = data[0] as
    | {
        id?: string
        items?: PackItem[]
        shipping_address?: { country_code?: string | null }
        shipping_methods?: CartPackContext["shipping_methods"]
      }
    | undefined
  if (!cart?.id) {
    return null
  }
  const items = cart.items ?? []
  return {
    id: cart.id,
    items,
    pack_type: cartPackType(items),
    country_code: cart.shipping_address?.country_code ?? null,
    shipping_methods: cart.shipping_methods ?? [],
  }
}

export const loadShippingOptionPackData = async (
  container: MedusaContainer,
  optionIds: string[]
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  if (!optionIds.length) {
    return new Map<string, ShippingOptionPackData>()
  }
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "data"],
    filters: { id: optionIds },
  })
  return new Map(
    data.flatMap((option) => {
      const id = typeof option.id === "string" ? option.id : null
      if (!id) {
        return []
      }
      return [[id, (option.data ?? {}) as ShippingOptionPackData] as const]
    })
  )
}

export const shippingOptionMatchesCart = async (
  container: MedusaContainer,
  cartId: string,
  optionId: string
) => {
  return shippingOptionMatchesLoadedCart(container, { id: cartId }, optionId)
}

export const shippingOptionMatchesLoadedCart = async (
  container: MedusaContainer,
  cart: LoadedCartPackSource | null | undefined,
  optionId: string
) => {
  const [packCart, options] = await Promise.all([
    resolveCartPackSource(container, cart),
    loadShippingOptionPackData(container, [optionId]),
  ])
  if (!packCart) {
    return false
  }
  return optionMatchesCart(
    options.get(optionId),
    packCart.items,
    packCart.country_code
  )
}

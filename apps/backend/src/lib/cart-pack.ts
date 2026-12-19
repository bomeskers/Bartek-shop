import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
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
  const cart = await loadCartPackContext(container, cartId)
  if (!cart) {
    return false
  }
  const options = await loadShippingOptionPackData(container, [optionId])
  return optionMatchesCart(options.get(optionId), cart.items, cart.country_code)
}

export const dropInvalidCartShippingMethods = async (
  container: MedusaContainer,
  cartId: string
) => {
  const cart = await loadCartPackContext(container, cartId)
  if (!cart?.shipping_methods.length) {
    return cart
  }

  const optionIds = cart.shipping_methods.flatMap((method) =>
    method.shipping_option_id ? [method.shipping_option_id] : []
  )
  const packData = await loadShippingOptionPackData(container, optionIds)
  const invalidIds = cart.shipping_methods.flatMap((method) => {
    const data =
      (method.shipping_option_id
        ? packData.get(method.shipping_option_id)
        : undefined) ?? method.data
    return optionMatchesCart(data, cart.items, cart.country_code)
      ? []
      : [method.id]
  })
  if (!invalidIds.length) {
    return cart
  }

  const cartModule = container.resolve(Modules.CART)
  await cartModule.deleteShippingMethods(invalidIds)
  return loadCartPackContext(container, cartId)
}

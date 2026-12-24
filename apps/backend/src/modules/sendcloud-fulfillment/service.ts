import { createRequire } from "module"
import path from "path"
import { MedusaError } from "@medusajs/framework/utils"
import {
  catalogWeightGrams,
  optionMatchesCart,
  type PackItem,
  type ShippingOptionPackData,
} from "../../lib/product-shipping"
import { withoutCustomerEmail } from "../../lib/sendcloud-email"
import {
  ORDER_CUSTOMS_FIELDS,
  sendcloudCustomsPayload,
  weightKgForItem,
  type CustomsOrder,
} from "../../lib/sendcloud-customs"

const requirePlugin = createRequire(path.join(process.cwd(), "package.json"))
const pluginProviderPath = requirePlugin.resolve(
  "@saphes/medusa-sendcloud-plugin/providers/sendcloud-fulfillment"
)
const PluginService = requirePlugin(
  path.join(path.dirname(pluginProviderPath), "service.js")
).default

type CartItem = PackItem & {
  quantity?: number
  product?: { weight?: number | null; handle?: string | null }
  variant?: {
    weight?: number | null
    product?: { weight?: number | null; handle?: string | null }
  }
}

type PriceContext = {
  cart?: {
    items?: CartItem[]
    shipping_address?: { country_code?: string | null }
  }
  items?: CartItem[]
  shipping_address?: { country_code?: string | null }
}

type ShippingOptionLike = {
  id?: string | number
  data?: { id?: string | number }
}

type Query = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, unknown>> }>
}

type ProviderCradle = {
  query?: Query
}

type SendcloudApi = {
  baseUrl?: string
  getAuthHeaders: () => Record<string, string>
  createParcel: (
    data: Record<string, unknown>
  ) => Promise<Record<string, unknown>>
  cancelParcel: (id: number) => Promise<unknown>
}

type ParcelItem = {
  description?: string
  quantity?: number
  value?: number
  product_id?: string
  weight?: number
  hs_code?: string | null
  origin_country?: string | null
}

type ParcelData = {
  name?: string
  company_name?: string
  address?: string
  address_2?: string
  house_number?: string
  city?: string
  postal_code?: string
  country?: string
  email?: string
  telephone?: string
  weight?: number
  order_number?: string
  external_reference?: string
  shipping_method?: number
  parcel_items?: ParcelItem[]
}

const v3BaseUrl = (baseUrl?: string) =>
  (baseUrl || "https://panel.sendcloud.sc/api/v2").replace(
    /\/api\/v2\/?$/,
    "/api/v3"
  )

const isClosedV2Parcels = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return (
    message.includes("API v2 is not available") ||
    message.includes("Please use API v3")
  )
}

const sendcloudJson = async (
  api: SendcloudApi,
  path: string,
  init: RequestInit = {}
) => {
  const response = await fetch(`${v3BaseUrl(api.baseUrl)}${path}`, {
    ...init,
    headers: {
      ...api.getAuthHeaders(),
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  })
  const text = await response.text()
  const body = text ? JSON.parse(text) : null
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Sendcloud API v3 ${path} returned ${response.status}: ${text}`
    )
  }
  return body
}

const loadOrderForCustoms = async (
  query: Query | undefined,
  orderId?: string
): Promise<CustomsOrder | null> => {
  if (!query || !orderId) {
    return null
  }
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_CUSTOMS_FIELDS,
    filters: { id: orderId },
  })
  return (data[0] as CustomsOrder | undefined) ?? null
}

const createIncomingOrder = async (
  api: SendcloudApi,
  parcelData: ParcelData,
  query?: Query
) => {
  const integrations = await sendcloudJson(api, "/integrations")
  const integration = (integrations?.data ?? []).find(
    (item: { system?: string; type?: string }) =>
      item.system === "api" || item.type === "api"
  ) ?? integrations?.data?.[0]
  if (!integration?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Sendcloud API integration was not found"
    )
  }

  const methodId = Number(parcelData.shipping_method)
  const deliveryIndicator = "Home delivery"
  let shippingOptionCode: string | null = null
  if (Number.isFinite(methodId) && methodId > 0) {
    const mapped = await sendcloudJson(api, "/compat/shipping-options", {
      method: "POST",
      body: JSON.stringify({ shipping_method_ids: [methodId] }),
    })
    const mappedCode = mapped?.data?.[String(methodId)]
    shippingOptionCode =
      typeof mappedCode === "string" && mappedCode && mappedCode !== "null"
        ? mappedCode
        : null
  }

  const medusaOrder =
    (await loadOrderForCustoms(query, parcelData.external_reference)) ?? {
      id: parcelData.external_reference,
      display_id: parcelData.order_number,
      shipping_address: {
        country_code: parcelData.country,
      },
    }
  const orderWeightKg = (medusaOrder.items ?? []).reduce(
    (total, item, index) => {
      const kg = weightKgForItem(item, parcelData.parcel_items?.[index]) ?? 0
      return total + kg * Math.max(1, Number(item.quantity ?? 1))
    },
    0
  )
  const parcelItems = (parcelData.parcel_items ?? []).map((item, index) => {
    const kg = weightKgForItem(medusaOrder.items?.[index] ?? {}, item)
    return kg != null ? { ...item, weight: kg } : item
  })
  const weightedParcel =
    orderWeightKg > 0
      ? {
          ...parcelData,
          weight: Math.round(orderWeightKg * 1000) / 1000,
          ...(parcelData.parcel_items ? { parcel_items: parcelItems } : {}),
        }
      : parcelData
  const customs = sendcloudCustomsPayload({
    order: {
      ...medusaOrder,
      display_id: medusaOrder.display_id ?? parcelData.order_number,
      shipping_address: {
        country_code:
          medusaOrder.shipping_address?.country_code ?? parcelData.country,
        province: medusaOrder.shipping_address?.province,
      },
    },
    parcelItems: weightedParcel.parcel_items,
    country: weightedParcel.country,
    province: medusaOrder.shipping_address?.province,
  })
  const items = customs.items.length
    ? customs.items
    : (weightedParcel.parcel_items ?? []).map((item) => ({
        name: item.description || "Item",
        quantity: item.quantity ?? 1,
        total_price: {
          value: Number(item.value ?? 0) * (item.quantity ?? 1),
          currency: "EUR",
        },
        sku: item.product_id,
      }))
  const total = items.reduce(
    (sum, item) => sum + Number(item.total_price.value),
    0
  )

  const created = await sendcloudJson(api, "/orders", {
    method: "POST",
    body: JSON.stringify([
      {
        order_id: parcelData.external_reference || parcelData.order_number,
        order_number: parcelData.order_number || parcelData.external_reference,
        order_details: {
          integration: { id: integration.id },
          status: { code: "ready_to_send", message: "Ready to ship" },
          order_created_at: new Date().toISOString(),
          order_items: items.length
            ? items
            : [
                {
                  name: "Order",
                  quantity: 1,
                  total_price: { value: total, currency: "EUR" },
                },
              ],
        },
        payment_details: {
          total_price: { value: total, currency: "EUR" },
          status: { code: "paid", message: "Paid" },
        },
        shipping_address: {
          name: parcelData.name,
          company_name: parcelData.company_name,
          address_line_1: parcelData.address,
          address_line_2: parcelData.address_2,
          house_number: parcelData.house_number,
          postal_code: parcelData.postal_code,
          city: parcelData.city,
          country_code: parcelData.country,
          phone_number: parcelData.telephone,
          ...(customs.state_province_code
            ? { state_province_code: customs.state_province_code }
            : {}),
        },
        ...(customs.customs_details
          ? { customs_details: customs.customs_details }
          : {}),
        shipping_details: {
          is_local_pickup: false,
          delivery_indicator: deliveryIndicator,
          measurement: {
            weight: {
              value: weightedParcel.weight ?? 0.1,
              unit: "kg",
            },
          },
          ...(shippingOptionCode
            ? {
                ship_with: {
                  type: "shipping_option_code",
                  properties: {
                    shipping_option_code: shippingOptionCode,
                  },
                },
              }
            : {}),
        },
      },
    ]),
  })

  const order = created?.data?.[0]
  if (!order?.id) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Sendcloud did not return an order id"
    )
  }

  return {
    id: order.id,
    tracking_number: null,
    tracking_url: null,
    carrier: { name: shippingOptionCode || deliveryIndicator },
    status: { message: "Incoming" },
    sendcloud_order: order,
  }
}

const deleteIncomingOrder = async (api: SendcloudApi, orderId: number) => {
  const response = await fetch(
    `${v3BaseUrl(api.baseUrl)}/orders/${orderId}`,
    {
      method: "DELETE",
      headers: api.getAuthHeaders(),
    }
  )
  if (response.status !== 204 && response.status !== 404) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Sendcloud order ${orderId} could not be deleted (${response.status})`
    )
  }
}

const isMedusaShippingOptionId = (id: string | number | undefined) =>
  typeof id === "string" && id.startsWith("so_")

const sendcloudMethodId = (option: ShippingOptionLike) => {
  if (option?.data?.id != null && option.data.id !== "") {
    return option.data.id
  }
  if (option?.id != null && !isMedusaShippingOptionId(option.id)) {
    return option.id
  }
  return null
}

const withPluginWeights = (context: PriceContext) => {
  const cart = context.cart ?? context
  const items = (cart.items ?? []).map((item) => {
    const weight = catalogWeightGrams(
      item.variant?.weight ??
        item.product?.weight ??
        item.variant?.product?.weight ??
        0
    )
    return {
      ...item,
      variant: {
        ...item.variant,
        product: {
          ...item.variant?.product,
          weight,
        },
      },
    }
  })

  if (context.cart) {
    return {
      ...context,
      cart: {
        ...context.cart,
        items,
      },
    }
  }

  return {
    ...context,
    items,
  }
}

/**
 * The plugin reads `variant.product.weight` and returns euro cents.
 * Medusa checkout context exposes `variant.weight` / `product.weight`, and
 * this store keeps amounts in major units.
 */
class SendcloudFulfillmentService extends PluginService {
  static identifier = "sendcloud-fulfillment"
  private readonly query_?: Query

  constructor(...args: unknown[]) {
    super(...args)
    this.query_ = (args[0] as ProviderCradle | undefined)?.query
    const api = (this as { sendCloudApi_?: SendcloudApi }).sendCloudApi_
    if (!api) {
      return
    }

    const createParcel = api.createParcel.bind(api)
    const cancelParcel = api.cancelParcel.bind(api)

    api.createParcel = async (parcelData) => {
      const payload = withoutCustomerEmail(parcelData)
      try {
        return await createParcel(payload)
      } catch (error) {
        if (!isClosedV2Parcels(error)) {
          throw error
        }
        return createIncomingOrder(api, payload as ParcelData, this.query_)
      }
    }

    api.cancelParcel = async (parcelId) => {
      try {
        return await cancelParcel(parcelId)
      } catch (error) {
        await deleteIncomingOrder(api, parcelId)
        return
      }
    }
  }

  private async resolveSendcloudMethodId(option: ShippingOptionLike) {
    const directId = sendcloudMethodId(option)
    if (directId != null) {
      return directId
    }
    if (!isMedusaShippingOptionId(option?.id) || !this.query_) {
      return null
    }
    const { data } = await this.query_.graph({
      entity: "shipping_option",
      fields: ["id", "data"],
      filters: { id: option.id },
    })
    const optionData = data[0]?.data
    if (optionData && typeof optionData === "object" && "id" in optionData) {
      const id = (optionData as { id?: string | number }).id
      return id ?? null
    }
    return null
  }

  async canCalculate(data: ShippingOptionLike) {
    const methodId = await this.resolveSendcloudMethodId(data)
    if (methodId == null) {
      // Admin updates send the Medusa option id and omit provider data.
      return isMedusaShippingOptionId(data?.id)
    }
    return super.canCalculate({ id: methodId })
  }

  async validateOption(data: ShippingOptionLike) {
    const methodId = await this.resolveSendcloudMethodId(data)
    if (methodId == null) {
      return isMedusaShippingOptionId(data?.id)
    }
    return super.validateOption({ id: methodId })
  }

  async calculatePrice(
    optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    context: PriceContext
  ) {
    const merged = { ...optionData, ...data } as ShippingOptionPackData
    const cart = context.cart ?? context
    const country =
      context.cart?.shipping_address?.country_code ??
      context.shipping_address?.country_code
    if (!optionMatchesCart(merged, cart.items, country)) {
      return {
        calculated_amount: 0,
        is_calculated_price_tax_inclusive: false,
      }
    }

    const result = await super.calculatePrice(
      optionData,
      { ...optionData, ...data },
      withPluginWeights(context)
    )
    const amount = Number(result?.calculated_amount ?? 0)
    return {
      ...result,
      calculated_amount: amount > 0 ? amount / 100 : 0,
    }
  }
}

export default SendcloudFulfillmentService

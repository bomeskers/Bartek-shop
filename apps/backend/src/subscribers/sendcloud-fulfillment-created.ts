import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

const SENDCLOUD_PROVIDER_ID = "sendcloud-fulfillment_sendcloud-fulfillment"

type SendcloudShipmentService = {
  createShipment: (data: Record<string, unknown>) => Promise<unknown>
  getShipmentByOrderId: (
    orderId: string
  ) => Promise<Array<{ id: string }>>
}

export default async function sendcloudFulfillmentCreated({
  event: { data },
  container,
}: SubscriberArgs<{ id?: string; fulfillment_id?: string; order_id?: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentId = data.fulfillment_id ?? data.id
  if (!fulfillmentId) {
    return
  }
  const { data: fulfillments } = await query.graph({
    entity: "fulfillment",
    fields: [
      "id",
      "provider_id",
      "data",
      "order.id",
      "order.email",
      "order.shipping_address.*",
    ],
    filters: { id: fulfillmentId },
  })
  const fulfillment = fulfillments[0]
  if (
    !fulfillment ||
    fulfillment.provider_id !== SENDCLOUD_PROVIDER_ID ||
    !fulfillment.order?.id
  ) {
    return
  }

  const sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
  const existing = await sendcloud.getShipmentByOrderId(fulfillment.order.id)
  if (existing.length) {
    return
  }

  const address = fulfillment.order.shipping_address
  const sendcloudData = (fulfillment.data ?? {}) as {
    id?: string | number
    tracking_number?: string | null
    tracking_url?: string | null
    carrier?: string | null
    sendcloud_data?: unknown
  }

  await sendcloud.createShipment({
    order_id: fulfillment.order.id,
    sendcloud_id: sendcloudData.id ? String(sendcloudData.id) : null,
    tracking_number: sendcloudData.tracking_number ?? null,
    tracking_url: sendcloudData.tracking_url ?? null,
    carrier: sendcloudData.carrier ?? null,
    status: "created",
    recipient_name: [address?.first_name, address?.last_name]
      .filter(Boolean)
      .join(" "),
    recipient_company: address?.company ?? null,
    recipient_address: address?.address_1 ?? "",
    recipient_house_number: "1",
    recipient_city: address?.city ?? "",
    recipient_postal_code: address?.postal_code ?? "",
    recipient_country: address?.country_code?.toUpperCase() ?? "NL",
    recipient_email: fulfillment.order.email ?? null,
    recipient_phone: address?.phone ?? null,
    sendcloud_response: sendcloudData.sendcloud_data ?? sendcloudData,
  })
}

export const config: SubscriberConfig = {
  event: "order.fulfillment_created",
}

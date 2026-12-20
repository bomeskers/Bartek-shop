import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  applyShipmentTracking,
  extractTracking,
  fetchSendcloudTracking,
} from "../lib/sendcloud-tracking"

type SendcloudShipmentService = {
  getShipmentByOrderId: (orderId: string) => Promise<
    Array<{
      id: string
      order_id: string
      sendcloud_id?: string | null
      tracking_number?: string | null
      tracking_url?: string | null
      carrier?: string | null
      created_at?: string | Date | null
    }>
  >
}

export default async function orderShippedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id?: string; order_id?: string; fulfillment_id?: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  let orderId = data.order_id
  const fulfillmentId = data.fulfillment_id ?? data.id

  if (!orderId && fulfillmentId) {
    const { data: fulfillments } = await query.graph({
      entity: "fulfillment",
      fields: ["id", "order.id", "data"],
      filters: { id: fulfillmentId },
    })
    orderId = fulfillments[0]?.order?.id
  }

  if (!orderId && data.id) {
    const { data: shipments } = await query.graph({
      entity: "order",
      fields: ["id", "fulfillments.id"],
      filters: { id: data.id },
    })
    orderId = shipments[0]?.id
  }

  if (!orderId) {
    return
  }

  let sendcloud: SendcloudShipmentService
  try {
    sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
  } catch {
    return
  }
  const shipments = await sendcloud.getShipmentByOrderId(orderId)
  const shipment = shipments[0]
  if (!shipment) {
    return
  }

  const remote = await fetchSendcloudTracking(shipment.sendcloud_id)
  const tracking = remote ?? extractTracking(shipment)
  await applyShipmentTracking(container, shipment, {
    tracking_number: tracking.tracking_number || shipment.tracking_number || null,
    tracking_url: tracking.tracking_url || shipment.tracking_url || null,
    carrier: tracking.carrier || shipment.carrier || null,
    parcel_id: tracking.parcel_id,
  })
}

export const config: SubscriberConfig = {
  event: ["shipment.created", "order.fulfillment_created"],
}

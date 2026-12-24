import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  emailIdempotencyKey,
  storefrontPath,
} from "../lib/shop-email"
import {
  applyShipmentTracking,
  extractTracking,
  fetchSendcloudParcel,
  syncMedusaFulfillmentFromSendcloud,
} from "../lib/sendcloud-tracking"
import { sendOrderShippedWorkflow } from "../workflows/send-order-shipped"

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

const resolveOrderId = async (
  query: {
    graph: (input: {
      entity: string
      fields: string[]
      filters: Record<string, unknown>
    }) => Promise<{ data: Array<Record<string, unknown>> }>
  },
  data: { id?: string; order_id?: string; fulfillment_id?: string }
) => {
  if (data.order_id) {
    return data.order_id
  }

  const fulfillmentId = data.fulfillment_id ?? data.id
  if (fulfillmentId) {
    const { data: fulfillments } = await query.graph({
      entity: "fulfillment",
      fields: ["id", "order.id"],
      filters: { id: fulfillmentId },
    })
    const order = fulfillments[0]?.order as { id?: string } | undefined
    if (order?.id) {
      return order.id
    }
  }

  if (data.id) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id"],
      filters: { id: data.id },
    })
    const orderId = orders[0]?.id
    return typeof orderId === "string" ? orderId : undefined
  }

  return undefined
}

export default async function orderShippedHandler({
  event,
  container,
}: SubscriberArgs<{
  id?: string
  order_id?: string
  fulfillment_id?: string
  no_notification?: boolean
}>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderId = await resolveOrderId(query, event.data)
  if (!orderId) {
    return
  }

  if (event.name === "shipment.created") {
    if (event.data.no_notification) {
      return
    }

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "email",
        "display_id",
        "fulfillments.labels.tracking_number",
        "fulfillments.labels.tracking_url",
        "fulfillments.data",
      ],
      filters: { id: orderId },
    })
    const order = orders[0]
    if (!order?.email) {
      return
    }

    let trackingNumber: string | null = null
    let trackingUrl: string | null = null
    let carrier: string | null = null
    try {
      const sendcloud = container.resolve(
        "sendcloud"
      ) as SendcloudShipmentService
      const shipment = (await sendcloud.getShipmentByOrderId(orderId))[0]
      trackingNumber = shipment?.tracking_number ?? null
      trackingUrl = shipment?.tracking_url ?? null
      carrier = shipment?.carrier ?? null
    } catch {
      // Sendcloud is optional for manual fulfillments.
    }

    const fulfillment = (order.fulfillments ?? []).find(Boolean)
    const fulfillmentData = (fulfillment?.data ?? {}) as Record<string, unknown>
    trackingNumber =
      trackingNumber ||
      fulfillment?.labels?.[0]?.tracking_number ||
      (typeof fulfillmentData.tracking_number === "string"
        ? fulfillmentData.tracking_number
        : null)
    trackingUrl =
      trackingUrl ||
      fulfillment?.labels?.[0]?.tracking_url ||
      (typeof fulfillmentData.tracking_url === "string"
        ? fulfillmentData.tracking_url
        : null)
    carrier =
      carrier ||
      (typeof fulfillmentData.carrier === "string"
        ? fulfillmentData.carrier
        : null)

    await sendOrderShippedWorkflow(container).run({
      input: {
        order_id: orderId,
        email: order.email,
        display_id: order.display_id,
        tracking_number: trackingNumber,
        tracking_url: trackingUrl,
        carrier,
        order_url: storefrontPath(`/order/${orderId}/confirmed`),
        idempotency_key: emailIdempotencyKey("order-shipped", orderId),
      },
    })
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

  const remote = await fetchSendcloudParcel(shipment.sendcloud_id)
  const tracking = remote ?? extractTracking(shipment)
  await applyShipmentTracking(container, shipment, {
    tracking_number: tracking.tracking_number || shipment.tracking_number || null,
    tracking_url: tracking.tracking_url || shipment.tracking_url || null,
    carrier: tracking.carrier || shipment.carrier || null,
    parcel_id: tracking.parcel_id,
  })
  if (remote) {
    await syncMedusaFulfillmentFromSendcloud(
      container,
      orderId,
      remote.status_id,
      {
        tracking_number:
          remote.tracking_number || shipment.tracking_number || null,
        tracking_url: remote.tracking_url || shipment.tracking_url || null,
        carrier: remote.carrier || shipment.carrier || null,
        parcel_id: remote.parcel_id,
      },
      remote.is_return
    )
  }
}

export const config: SubscriberConfig = {
  event: ["shipment.created", "order.fulfillment_created"],
}

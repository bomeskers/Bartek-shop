import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  SENDCLOUD_PROVIDER_ID,
  sendcloudV3BaseUrl,
} from "./sendcloud-labels"
import {
  emailIdempotencyKey,
  SHIPPED_WITHOUT_TRACKING_AFTER_MS,
  storefrontPath,
} from "./shop-email"
import { sendOrderShippedWorkflow } from "../workflows/send-order-shipped"

export type TrackingInfo = {
  tracking_number: string | null
  tracking_url: string | null
  carrier: string | null
  parcel_id: string | null
}

type SendcloudShipment = {
  id: string
  order_id: string
  sendcloud_id?: string | null
  tracking_number?: string | null
  tracking_url?: string | null
  carrier?: string | null
  status?: string | null
  created_at?: string | Date | null
}

type SendcloudShipmentService = {
  listShipments: (
    filters?: Record<string, unknown>
  ) => Promise<SendcloudShipment[]>
  getShipmentByOrderId: (orderId: string) => Promise<SendcloudShipment[]>
  updateSendCloudShipments?: (
    data: Record<string, unknown>
  ) => Promise<unknown>
  updateShipmentStatus: (
    id: string,
    status: string,
    data: Record<string, unknown>
  ) => Promise<unknown>
}

export const shipmentStatusUpdate = (
  shipmentId: string,
  status: string,
  tracking: {
    tracking_number?: string | null
    tracking_url?: string | null
    carrier?: string | null
    parcel_id?: string | null
  }
) => ({
  id: shipmentId,
  status,
  tracking_number: tracking.tracking_number ?? null,
  tracking_url: tracking.tracking_url ?? null,
  carrier: tracking.carrier ?? null,
  ...(tracking.parcel_id ? { sendcloud_id: tracking.parcel_id } : {}),
})

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : null

const asString = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null

export const extractTracking = (payload: unknown): TrackingInfo => {
  const root = asRecord(payload) ?? {}
  const data = asRecord(root.data)
  const parcels = Array.isArray(root.parcels)
    ? root.parcels
    : Array.isArray(data?.parcels)
      ? data.parcels
      : null
  const parcel =
    asRecord(root.parcel) ||
    (parcels ? asRecord(parcels[0]) : null) ||
    data ||
    root
  const shipping = asRecord(parcel.shipping) || asRecord(root.shipping)
  const carrier =
    asString(asRecord(parcel.carrier)?.name) ||
    asString(parcel.carrier) ||
    asString(root.carrier) ||
    asString(shipping?.carrier)

  return {
    tracking_number:
      asString(parcel.tracking_number) ||
      asString(root.tracking_number) ||
      asString(shipping?.tracking_number),
    tracking_url:
      asString(parcel.tracking_url) ||
      asString(parcel.tracking_url_url) ||
      asString(root.tracking_url) ||
      asString(shipping?.tracking_url),
    carrier,
    parcel_id:
      asString(parcel.id) ||
      (typeof parcel.id === "number" ? String(parcel.id) : null) ||
      asString(root.id),
  }
}

const v3BaseUrl = (baseUrl?: string) =>
  (baseUrl || "https://panel.sendcloud.sc/api/v2").replace(
    /\/api\/v2\/?$/,
    "/api/v3"
  )

const sendcloudAuthHeader = () => {
  const key = process.env.SENDCLOUD_API_KEY
  const secret = process.env.SENDCLOUD_API_SECRET
  if (!key || !secret) {
    return null
  }
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`
}

const fetchJson = async (url: string) => {
  const authorization = sendcloudAuthHeader()
  if (!authorization) {
    return null
  }
  const response = await fetch(url, {
    headers: {
      Authorization: authorization,
      Accept: "application/json",
    },
  })
  if (!response.ok) {
    return null
  }
  return response.json()
}

export const fetchSendcloudTracking = async (
  sendcloudId?: string | null
): Promise<TrackingInfo | null> => {
  if (!sendcloudId) {
    return null
  }

  const v2Base =
    process.env.SENDCLOUD_BASE_URL || "https://panel.sendcloud.sc/api/v2"
  const parcel = await fetchJson(`${v2Base.replace(/\/$/, "")}/parcels/${sendcloudId}`)
  if (parcel) {
    const tracking = extractTracking(parcel)
    if (tracking.tracking_number || tracking.tracking_url) {
      return tracking
    }
  }

  const order = await fetchJson(`${v3BaseUrl(v2Base)}/orders/${sendcloudId}`)
  if (order) {
    const tracking = extractTracking(order)
    if (tracking.tracking_number || tracking.tracking_url) {
      return tracking
    }
  }

  const shipment = await fetchJson(
    `${sendcloudV3BaseUrl(v2Base)}/shipments/${sendcloudId}`
  )
  if (shipment) {
    return extractTracking(shipment)
  }

  return parcel || order ? extractTracking(parcel ?? order) : null
}

export const findShipmentForParcel = async (
  sendcloud: SendcloudShipmentService,
  parcel: {
    id?: string | number
    order_number?: string
    external_reference?: string
  }
) => {
  if (parcel.id != null) {
    const byParcel = await sendcloud.listShipments({
      sendcloud_id: String(parcel.id),
    })
    if (byParcel[0]) {
      return byParcel[0]
    }
  }

  const orderId = parcel.external_reference
  if (orderId) {
    const byOrder = await sendcloud.getShipmentByOrderId(orderId)
    if (byOrder[0]) {
      return byOrder[0]
    }
  }

  if (parcel.order_number) {
    const all = await sendcloud.listShipments({})
    return (
      all.find((shipment) => shipment.order_id === parcel.order_number) ||
      all.find((shipment) => shipment.sendcloud_id === parcel.order_number) ||
      null
    )
  }

  return null
}

const persistFulfillmentTracking = async (
  container: MedusaContainer,
  orderId: string,
  tracking: TrackingInfo
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "email",
      "display_id",
      "fulfillments.id",
      "fulfillments.provider_id",
      "fulfillments.data",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: orderId },
  })
  const order = orders[0]
  const fulfillments = (order?.fulfillments ?? []).filter(
    (item): item is NonNullable<typeof item> => !!item?.id
  )
  const fulfillment =
    fulfillments.find(
      (item) => item.provider_id === SENDCLOUD_PROVIDER_ID
    ) ?? fulfillments[0]
  if (!fulfillment?.id) {
    return order
  }

  const currentData = (fulfillment.data ?? {}) as Record<string, unknown>
  const fulfillmentModule = container.resolve(Modules.FULFILLMENT) as {
    updateFulfillment: (
      id: string,
      data: Record<string, unknown>
    ) => Promise<unknown>
    listFulfillmentLabels?: (
      filters: Record<string, unknown>
    ) => Promise<Array<{ id: string }>>
    createFulfillmentLabels?: (
      data: Record<string, unknown>
    ) => Promise<unknown>
  }
  await fulfillmentModule.updateFulfillment(fulfillment.id, {
    data: {
      ...currentData,
      tracking_number: tracking.tracking_number,
      tracking_url: tracking.tracking_url,
      carrier: tracking.carrier ?? currentData.carrier,
      ...(tracking.parcel_id ? { parcel_id: tracking.parcel_id } : {}),
    },
  })

  if (tracking.tracking_number) {
    const existing = fulfillmentModule.listFulfillmentLabels
      ? await fulfillmentModule.listFulfillmentLabels({
          fulfillment_id: fulfillment.id,
        })
      : fulfillment.labels ?? []
    if (!existing.length && fulfillmentModule.createFulfillmentLabels) {
      await fulfillmentModule.createFulfillmentLabels({
        fulfillment_id: fulfillment.id,
        tracking_number: tracking.tracking_number,
        tracking_url: tracking.tracking_url || tracking.tracking_number,
        label_url: tracking.tracking_url || tracking.tracking_number,
      })
    }
  }

  return order
}

export const applyShipmentTracking = async (
  container: MedusaContainer,
  shipment: SendcloudShipment,
  tracking: TrackingInfo,
  status = "announced"
) => {
  const sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
  const update = shipmentStatusUpdate(shipment.id, status, {
    tracking_number: tracking.tracking_number ?? shipment.tracking_number,
    tracking_url: tracking.tracking_url ?? shipment.tracking_url,
    carrier: tracking.carrier ?? shipment.carrier,
    parcel_id: tracking.parcel_id,
  })
  if (sendcloud.updateSendCloudShipments) {
    await sendcloud.updateSendCloudShipments(update)
  } else {
    await sendcloud.updateShipmentStatus(shipment.id, status, update)
  }

  const order = await persistFulfillmentTracking(
    container,
    shipment.order_id,
    tracking
  )

  const trackingNumber = tracking.tracking_number || shipment.tracking_number
  const createdAt = shipment.created_at
    ? new Date(shipment.created_at).getTime()
    : Date.now()
  const waitedLongEnough =
    Date.now() - createdAt >= SHIPPED_WITHOUT_TRACKING_AFTER_MS

  if (!order?.email) {
    return
  }
  if (!trackingNumber && !waitedLongEnough) {
    return
  }

  await sendOrderShippedWorkflow(container).run({
    input: {
      order_id: shipment.order_id,
      email: order.email,
      display_id: order.display_id,
      tracking_number: trackingNumber ?? null,
      tracking_url: tracking.tracking_url || shipment.tracking_url || null,
      carrier: tracking.carrier || shipment.carrier || null,
      order_url: storefrontPath(`/order/${shipment.order_id}/confirmed`),
      idempotency_key: emailIdempotencyKey("order-shipped", shipment.order_id),
    },
  })
}

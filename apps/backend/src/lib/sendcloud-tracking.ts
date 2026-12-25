import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  SENDCLOUD_PROVIDER_ID,
  sendcloudV3BaseUrl,
} from "./sendcloud-labels"

export type TrackingInfo = {
  tracking_number: string | null
  tracking_url: string | null
  carrier: string | null
  parcel_id: string | null
}

export type SendcloudParcelSnapshot = TrackingInfo & {
  status_id: number | null
  status_message: string | null
  is_return: boolean
}

export type SendcloudFulfillmentAction = "none" | "ship" | "deliver"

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

type FulfillmentItem = {
  line_item_id?: string | null
  quantity?: number | null
}

type OrderFulfillment = {
  id: string
  provider_id?: string | null
  data?: Record<string, unknown> | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
  items?: Array<FulfillmentItem | null> | null
  labels?: Array<{
    tracking_number?: string | null
    tracking_url?: string | null
  }> | null
}

const PRE_TRANSIT_STATUS_IDS = new Set([
  0, // missing
  1, // Announced
  13, // Announced: not collected
  15, // Error collecting
  999, // No label
  1000, // Ready to send
  1001, // Being announced
  1002, // Announcement failed
  1337, // Unknown
  1998, // Cancelled upstream
  1999, // Cancellation requested
  2000, // Cancelled
  2001, // Submitting cancellation request
])

const DELIVERED_STATUS_IDS = new Set([
  11, // Delivered
  93, // Shipment collected by customer
])

const STATUS_NAMES: Record<number, string> = {
  1: "announced",
  3: "en_route_to_sorting_center",
  4: "delivery_delayed",
  5: "sorted",
  6: "not_sorted",
  7: "being_sorted",
  8: "delivery_attempt_failed",
  11: "delivered",
  12: "awaiting_customer_pickup",
  13: "announced_not_collected",
  15: "error_collecting",
  22: "shipment_picked_up_by_driver",
  80: "unable_to_deliver",
  91: "parcel_en_route",
  92: "driver_en_route",
  93: "shipment_collected_by_customer",
  999: "no_label",
  1000: "ready_to_send",
  1001: "being_announced",
  1002: "announcement_failed",
  1337: "unknown",
  2000: "cancelled",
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

const asString = (value: unknown) => {
  if (typeof value === "string" && value.trim()) {
    return value.trim()
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value)
  }
  return null
}

const asQuantity = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  if (value && typeof value === "object") {
    const record = value as { numeric?: unknown; value?: unknown }
    return asQuantity(record.numeric ?? record.value)
  }
  return 0
}

const asStatusId = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

const parcelFromPayload = (payload: unknown) => {
  const root = asRecord(payload) ?? {}
  const data = asRecord(root.data)
  const parcels = Array.isArray(root.parcels)
    ? root.parcels
    : Array.isArray(data?.parcels)
      ? data.parcels
      : null
  return (
    asRecord(root.parcel) ||
    (parcels ? asRecord(parcels[0]) : null) ||
    data ||
    root
  )
}

export const fulfillmentActionForSendcloudStatus = (
  statusId?: number | null
): SendcloudFulfillmentAction => {
  if (statusId == null || !Number.isFinite(statusId)) {
    return "none"
  }
  if (DELIVERED_STATUS_IDS.has(statusId)) {
    return "deliver"
  }
  if (PRE_TRANSIT_STATUS_IDS.has(statusId)) {
    return "none"
  }
  return "ship"
}

export const sendcloudShipmentStatusName = (statusId?: number | null) => {
  if (statusId == null) {
    return "unknown"
  }
  return STATUS_NAMES[statusId] || `status_${statusId}`
}

const PLUGIN_SHIPMENT_STATUSES = new Set([
  "created",
  "pending",
  "announced",
  "en_route_to_sorting_center",
  "delivered_at_sorting_center",
  "sorted",
  "en_route",
  "delivered",
  "exception",
  "unknown",
])

const PLUGIN_STATUS_BY_NAME: Record<string, string> = {
  created: "created",
  pending: "pending",
  announced: "announced",
  ready_to_send: "announced",
  announced_not_collected: "announced",
  being_announced: "pending",
  no_label: "pending",
  announcement_failed: "exception",
  cancelled: "exception",
  error_collecting: "exception",
  delivery_attempt_failed: "exception",
  unable_to_deliver: "exception",
  en_route_to_sorting_center: "en_route_to_sorting_center",
  delivered_at_sorting_center: "delivered_at_sorting_center",
  sorted: "sorted",
  not_sorted: "sorted",
  being_sorted: "sorted",
  en_route: "en_route",
  parcel_en_route: "en_route",
  driver_en_route: "en_route",
  shipment_picked_up_by_driver: "en_route",
  delivery_delayed: "en_route",
  awaiting_customer_pickup: "en_route",
  delivered: "delivered",
  shipment_collected_by_customer: "delivered",
  unknown: "unknown",
}

export const pluginShipmentStatus = (status?: string | null) => {
  if (!status) {
    return "unknown"
  }
  if (PLUGIN_SHIPMENT_STATUSES.has(status)) {
    return status
  }
  return PLUGIN_STATUS_BY_NAME[status] || "unknown"
}

export const activeSendcloudFulfillment = <
  T extends {
    provider_id?: string | null
    canceled_at?: string | Date | null
  },
>(
  fulfillments?: Array<T | null> | null
) =>
  (fulfillments ?? []).find(
    (item) =>
      item?.provider_id === SENDCLOUD_PROVIDER_ID && !item.canceled_at
  ) ?? null

export const extractTracking = (payload: unknown): TrackingInfo => {
  const root = asRecord(payload) ?? {}
  const parcel = parcelFromPayload(payload)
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
    parcel_id: asString(parcel.id) || asString(root.id),
  }
}

export const extractParcelSnapshot = (
  payload: unknown
): SendcloudParcelSnapshot => {
  const parcel = parcelFromPayload(payload)
  const status = asRecord(parcel.status)
  return {
    ...extractTracking(payload),
    status_id: asStatusId(status?.id) ?? asStatusId(parcel.status_id),
    status_message: asString(status?.message) || asString(parcel.status),
    is_return: parcel.is_return === true,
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

export const fetchSendcloudParcel = async (
  sendcloudId?: string | null
): Promise<SendcloudParcelSnapshot | null> => {
  if (!sendcloudId) {
    return null
  }

  const v2Base =
    process.env.SENDCLOUD_BASE_URL || "https://panel.sendcloud.sc/api/v2"
  const parcel = await fetchJson(
    `${v2Base.replace(/\/$/, "")}/parcels/${sendcloudId}`
  )
  if (parcel) {
    const snapshot = extractParcelSnapshot(parcel)
    if (
      snapshot.tracking_number ||
      snapshot.tracking_url ||
      snapshot.status_id != null
    ) {
      return snapshot
    }
  }

  const order = await fetchJson(`${v3BaseUrl(v2Base)}/orders/${sendcloudId}`)
  if (order) {
    const snapshot = extractParcelSnapshot(order)
    if (
      snapshot.tracking_number ||
      snapshot.tracking_url ||
      snapshot.status_id != null
    ) {
      return snapshot
    }
  }

  const shipment = await fetchJson(
    `${sendcloudV3BaseUrl(v2Base)}/shipments/${sendcloudId}`
  )
  if (shipment) {
    return extractParcelSnapshot(shipment)
  }

  return parcel || order ? extractParcelSnapshot(parcel ?? order) : null
}

export const fetchSendcloudTracking = async (
  sendcloudId?: string | null
): Promise<TrackingInfo | null> => {
  const snapshot = await fetchSendcloudParcel(sendcloudId)
  if (!snapshot) {
    return null
  }
  return {
    tracking_number: snapshot.tracking_number,
    tracking_url: snapshot.tracking_url,
    carrier: snapshot.carrier,
    parcel_id: snapshot.parcel_id,
  }
}

const shipmentForOrder = async (
  sendcloud: SendcloudShipmentService,
  orderId?: string | null
) => {
  if (!orderId) {
    return null
  }
  const byOrder = await sendcloud.getShipmentByOrderId(orderId)
  return byOrder[0] ?? null
}

export const findShipmentForParcel = async (
  sendcloud: SendcloudShipmentService,
  parcel: {
    id?: string | number
    order_number?: string
    external_reference?: string
    external_order_id?: string
  },
  container?: MedusaContainer
) => {
  if (parcel.id != null) {
    const byParcel = await sendcloud.listShipments({
      sendcloud_id: String(parcel.id),
    })
    if (byParcel[0]) {
      return byParcel[0]
    }
  }

  const orderIds = [
    parcel.external_reference,
    parcel.external_order_id,
    parcel.order_number?.startsWith("order_") ? parcel.order_number : null,
  ]
  for (const orderId of orderIds) {
    const match = await shipmentForOrder(sendcloud, orderId)
    if (match) {
      return match
    }
  }

  if (container && parcel.order_number) {
    const displayId = Number(parcel.order_number)
    if (Number.isFinite(displayId)) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["id"],
        filters: { display_id: String(displayId) },
      })
      const match = await shipmentForOrder(sendcloud, orders[0]?.id)
      if (match) {
        return match
      }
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
      "fulfillments.canceled_at",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: orderId },
  })
  const order = orders[0]
  const fulfillment = activeSendcloudFulfillment(order?.fulfillments)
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

const alreadyApplied = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return /already been created|already been marked delivered|already marked delivered/i.test(
    message
  )
}

const sendcloudFulfillmentForOrder = async (
  container: MedusaContainer,
  orderId: string
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "fulfillments.id",
      "fulfillments.provider_id",
      "fulfillments.data",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
      "fulfillments.items.line_item_id",
      "fulfillments.items.quantity",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: orderId },
  })
  const order = orders[0]
  const fulfillment = activeSendcloudFulfillment(
    order?.fulfillments as Array<OrderFulfillment | null> | undefined
  )
  return fulfillment
}

const shipmentLabels = (tracking: TrackingInfo) => {
  if (!tracking.tracking_number) {
    return []
  }
  const trackingUrl = tracking.tracking_url || tracking.tracking_number
  return [
    {
      tracking_number: tracking.tracking_number,
      tracking_url: trackingUrl,
      label_url: trackingUrl,
    },
  ]
}

export const isSendcloudFulfillmentDelivered = async (
  container: MedusaContainer,
  orderId: string
) => {
  const fulfillment = await sendcloudFulfillmentForOrder(container, orderId)
  return !!fulfillment?.delivered_at
}

export const syncMedusaFulfillmentFromSendcloud = async (
  container: MedusaContainer,
  orderId: string,
  statusId: number | null | undefined,
  tracking: TrackingInfo,
  isReturn = false
) => {
  if (isReturn) {
    return
  }

  const action = fulfillmentActionForSendcloudStatus(statusId)
  if (action === "none") {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const fulfillment = await sendcloudFulfillmentForOrder(container, orderId)
  if (!fulfillment?.id || fulfillment.canceled_at) {
    return
  }

  if (!fulfillment.shipped_at) {
    const items = (fulfillment.items ?? [])
      .filter((item) => !!item?.line_item_id)
      .map((item) => ({
        id: item?.line_item_id as string,
        quantity: asQuantity(item?.quantity),
      }))
      .filter((item) => item.quantity > 0)

    if (!items.length) {
      logger.warn(
        `Sendcloud fulfillment ${fulfillment.id} has no items to mark shipped`
      )
      return
    }

    try {
      await createOrderShipmentWorkflow(container).run({
        input: {
          order_id: orderId,
          fulfillment_id: fulfillment.id,
          items,
          labels: shipmentLabels({
            tracking_number:
              tracking.tracking_number ||
              fulfillment.labels?.[0]?.tracking_number ||
              null,
            tracking_url:
              tracking.tracking_url ||
              fulfillment.labels?.[0]?.tracking_url ||
              null,
            carrier: tracking.carrier,
            parcel_id: tracking.parcel_id,
          }),
        },
      })
    } catch (error) {
      if (!alreadyApplied(error)) {
        throw error
      }
    }
  }

  if (action !== "deliver" || fulfillment.delivered_at) {
    return
  }

  try {
    await markOrderFulfillmentAsDeliveredWorkflow(container).run({
      input: {
        orderId,
        fulfillmentId: fulfillment.id,
      },
    })
  } catch (error) {
    if (!alreadyApplied(error)) {
      throw error
    }
  }
}

export const applyShipmentTracking = async (
  container: MedusaContainer,
  shipment: SendcloudShipment,
  tracking: TrackingInfo,
  status = "announced"
) => {
  const sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
  const update = shipmentStatusUpdate(shipment.id, pluginShipmentStatus(status), {
    tracking_number: tracking.tracking_number ?? shipment.tracking_number,
    tracking_url: tracking.tracking_url ?? shipment.tracking_url,
    carrier: tracking.carrier ?? shipment.carrier,
    parcel_id: tracking.parcel_id,
  })
  if (sendcloud.updateSendCloudShipments) {
    await sendcloud.updateSendCloudShipments(update)
  } else {
    await sendcloud.updateShipmentStatus(
      shipment.id,
      pluginShipmentStatus(status),
      update
    )
  }

  await persistFulfillmentTracking(container, shipment.order_id, tracking)
}

export const syncSendcloudParcelStatus = async (
  container: MedusaContainer,
  shipment: SendcloudShipment,
  snapshot: {
    tracking_number?: string | null
    tracking_url?: string | null
    carrier?: string | null
    parcel_id?: string | null
    status_id?: number | null
    is_return?: boolean
  }
) => {
  const tracking: TrackingInfo = {
    tracking_number:
      snapshot.tracking_number || shipment.tracking_number || null,
    tracking_url: snapshot.tracking_url || shipment.tracking_url || null,
    carrier: snapshot.carrier || shipment.carrier || null,
    parcel_id: snapshot.parcel_id ?? null,
  }
  await applyShipmentTracking(
    container,
    shipment,
    tracking,
    snapshot.status_id == null
      ? shipment.status || "announced"
      : sendcloudShipmentStatusName(snapshot.status_id)
  )
  await syncMedusaFulfillmentFromSendcloud(
    container,
    shipment.order_id,
    snapshot.status_id,
    tracking,
    snapshot.is_return === true
  )
}

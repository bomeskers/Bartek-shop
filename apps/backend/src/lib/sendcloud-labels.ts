import { MedusaError } from "@medusajs/framework/utils"

export const SENDCLOUD_PROVIDER_ID =
  "sendcloud-fulfillment_sendcloud-fulfillment"

export type SendcloudLabelResult = {
  parcel_id: string
  tracking_number: string | null
  tracking_url: string | null
  carrier: string | null
  pdf: Buffer
  created: boolean
}

type JsonRecord = Record<string, unknown>

const asRecord = (value: unknown): JsonRecord | null =>
  value && typeof value === "object" ? (value as JsonRecord) : null

const asString = (value: unknown) => {
  if (typeof value === "string" && value.trim()) {
    return value.trim()
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value)
  }
  return null
}

export const sendcloudV3BaseUrl = (baseUrl?: string) =>
  (baseUrl || process.env.SENDCLOUD_BASE_URL || "https://panel.sendcloud.sc/api/v2")
    .replace(/\/$/, "")
    .replace(/\/api\/v2\/?$/, "/api/v3")

export const sendcloudAuthHeader = () => {
  const key = process.env.SENDCLOUD_API_KEY
  const secret = process.env.SENDCLOUD_API_SECRET
  if (!key || !secret) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "SENDCLOUD_API_KEY and SENDCLOUD_API_SECRET are required"
    )
  }
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`
}

export const decodeLabelFile = (file: string) => Buffer.from(file, "base64")

export const isRetryableLabelError = (status: number, body: string) =>
  status === 404 &&
  (body.includes("not_found_requested_orders") ||
    body.includes("not found") ||
    body.includes("Not Found"))

export const shippingOptionCodeFromCompat = (value: unknown) => {
  const code = asString(value)
  if (!code || code === "null") {
    return null
  }
  return code
}

export const parseCreatedLabel = (payload: unknown): SendcloudLabelResult => {
  const root = asRecord(payload) ?? {}
  const rows = Array.isArray(root.data) ? root.data : [root.data ?? root]
  const row = asRecord(rows[0])
  const label = asRecord(row?.label)
  const file = asString(label?.file)
  const parcelId = asString(row?.parcel_id)
  if (!row || !parcelId || !file) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Sendcloud did not return a shipping label"
    )
  }

  const carrier =
    asString(asRecord(row.carrier)?.name) ||
    asString(row.carrier) ||
    asString(asRecord(asRecord(row.ship_with)?.properties)?.shipping_option_code)

  return {
    parcel_id: parcelId,
    tracking_number: asString(row.tracking_number),
    tracking_url: asString(row.tracking_url),
    carrier,
    pdf: decodeLabelFile(file),
    created: true,
  }
}

export const sendcloudErrorMessage = (status: number, body: string) => {
  try {
    const parsed = JSON.parse(body) as {
      errors?: Array<{ detail?: string; title?: string }>
      detail?: string
      message?: string
    }
    const detail =
      parsed.errors?.map((error) => error.detail || error.title).filter(Boolean)[0] ||
      parsed.detail ||
      parsed.message
    if (detail) {
      return `Sendcloud returned ${status}: ${detail}`
    }
  } catch {
    // Use the raw body when Sendcloud does not return JSON.
  }
  return `Sendcloud returned ${status}${body ? `: ${body}` : ""}`
}

const sendcloudRequest = async (
  path: string,
  init: RequestInit = {}
) => {
  const response = await fetch(`${sendcloudV3BaseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: sendcloudAuthHeader(),
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  })
  const buffer = Buffer.from(await response.arrayBuffer())
  return { response, buffer, text: buffer.toString("utf8") }
}

const sendcloudJson = async <T>(path: string, init: RequestInit = {}) => {
  const { response, text } = await sendcloudRequest(path, init)
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      sendcloudErrorMessage(response.status, text)
    )
  }
  return (text ? JSON.parse(text) : null) as T
}

export const resolveSendcloudIntegrationId = async () => {
  const integrations = await sendcloudJson<{
    data?: Array<{ id?: number; system?: string; type?: string }>
  }>("/integrations")
  const integration =
    (integrations?.data ?? []).find(
      (item) => item.system === "api" || item.type === "api"
    ) ?? integrations?.data?.[0]
  if (!integration?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Sendcloud API integration was not found"
    )
  }
  return integration.id
}

export const mapShippingMethodToOptionCode = async (
  methodId?: string | number | null
) => {
  const id = Number(methodId)
  if (!Number.isFinite(id) || id <= 0) {
    return null
  }
  const mapped = await sendcloudJson<{ data?: Record<string, unknown> }>(
    "/compat/shipping-options",
    {
      method: "POST",
      body: JSON.stringify({ shipping_method_ids: [id] }),
    }
  )
  return shippingOptionCodeFromCompat(mapped?.data?.[String(id)])
}

export const downloadParcelLabel = async (parcelId: string) => {
  const { response, buffer, text } = await sendcloudRequest(
    `/parcels/${parcelId}/documents/label?paper_size=A6`,
    {
      headers: {
        Accept: "application/pdf",
      },
    }
  )
  if (!response.ok) {
    return null
  }
  if (!buffer.length || text.startsWith("{") || text.startsWith("[")) {
    return null
  }
  return buffer
}

const orderFromPayload = (payload: unknown) => {
  const root = asRecord(payload)
  const data = root?.data
  if (Array.isArray(data)) {
    return asRecord(data[0])
  }
  return asRecord(data) ?? root
}

export const patchSendcloudOrder = async (
  sendcloudId: string | number,
  body: Record<string, unknown>
) =>
  sendcloudJson(`/orders/${sendcloudId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })

export const findSendcloudOrder = async ({
  sendcloudId,
  orderId,
  displayId,
}: {
  sendcloudId?: string | null
  orderId: string
  displayId?: string | number | null
}) => {
  if (sendcloudId) {
    const { response, text } = await sendcloudRequest(`/orders/${sendcloudId}`)
    if (response.ok) {
      const order = orderFromPayload(text ? JSON.parse(text) : null)
      if (order?.id) {
        return order
      }
    }
  }

  const queries = [
    `/orders?order_id=${encodeURIComponent(orderId)}`,
    displayId != null
      ? `/orders?order_number=${encodeURIComponent(String(displayId))}`
      : null,
  ].filter(Boolean) as string[]

  for (const path of queries) {
    const listed = await sendcloudJson<{ data?: unknown }>(path)
    const order = orderFromPayload(listed)
    if (order?.id) {
      return order
    }
  }

  return null
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const createSendcloudLabel = async ({
  integrationId,
  orderId,
  shippingOptionCode,
}: {
  integrationId: number
  orderId: string
  shippingOptionCode?: string | null
}) => {
  const body = {
    integration_id: integrationId,
    label_details: {
      mime_type: "application/pdf",
      dpi: 72,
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
    order: {
      order_id: orderId,
      apply_shipping_rules: false,
    },
  }

  let lastError = "Sendcloud did not create a shipping label"
  for (let attempt = 0; attempt < 5; attempt++) {
    const { response, text } = await sendcloudRequest("/orders/create-label-sync", {
      method: "POST",
      body: JSON.stringify(body),
    })
    if (response.ok) {
      return parseCreatedLabel(text ? JSON.parse(text) : null)
    }
    lastError = sendcloudErrorMessage(response.status, text)
    if (!isRetryableLabelError(response.status, text) || attempt === 4) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, lastError)
    }
    await sleep(2000)
  }

  throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, lastError)
}

const FAILED_PARCEL_STATUSES = new Set([
  "ANNOUNCEMENT_FAILED",
  "CANCELLED",
  "CANCELED",
  "1002",
  "2000",
])

const parcelStatusCode = (parcel: JsonRecord) => {
  const status = asRecord(parcel.status)
  return (
    asString(status?.code) ||
    asString(status?.id) ||
    asString(parcel.status) ||
    asString(parcel.status_id)
  )
}

const parcelHasLabel = (parcel: JsonRecord) => {
  if (asString(parcel.tracking_number)) {
    return true
  }
  const documents = parcel.documents
  if (Array.isArray(documents) && documents.length) {
    return true
  }
  const label = asRecord(parcel.label)
  return !!(label && (label.normal_printer || label.label_printer || label.file))
}

const announcedParcelFromShipment = (shipment: JsonRecord | null) => {
  if (!shipment) {
    return null
  }
  const parcels = Array.isArray(shipment.parcels) ? shipment.parcels : []
  for (const item of parcels) {
    const parcel = asRecord(item)
    const parcelId = asString(parcel?.id)
    if (!parcel || !parcelId) {
      continue
    }
    const status = parcelStatusCode(parcel)
    if (status && FAILED_PARCEL_STATUSES.has(status.toUpperCase())) {
      continue
    }
    if (!parcelHasLabel(parcel)) {
      continue
    }
    return {
      parcel_id: parcelId,
      tracking_number: asString(parcel.tracking_number),
      tracking_url: asString(parcel.tracking_url),
      carrier:
        asString(asRecord(shipment.carrier)?.name) || asString(shipment.carrier),
    }
  }
  return null
}

export const parcelFromShipmentPayload = (payload: unknown) => {
  const root = asRecord(payload) ?? {}
  const data = root.data
  const shipments = Array.isArray(data)
    ? data
    : [asRecord(data) ?? root]
  for (const item of shipments) {
    const announced = announcedParcelFromShipment(asRecord(item))
    if (announced) {
      return announced
    }
  }
  return null
}

export const findAnnouncedParcel = async ({
  orderNumber,
  displayId,
}: {
  orderNumber?: string | null
  displayId?: string | number | null
}) => {
  const numbers = [orderNumber, displayId != null ? String(displayId) : null]
    .filter(
      (value, index, list): value is string =>
        !!value && list.indexOf(value) === index
    )

  for (const value of numbers) {
    const { response, text } = await sendcloudRequest(
      `/shipments?order_number=${encodeURIComponent(value)}`
    )
    if (!response.ok) {
      continue
    }
    const parcel = parcelFromShipmentPayload(text ? JSON.parse(text) : null)
    if (parcel) {
      return parcel
    }
  }

  return null
}

export const parcelIdFromFulfillmentData = (
  data?: Record<string, unknown> | null
) => asString(data?.parcel_id)

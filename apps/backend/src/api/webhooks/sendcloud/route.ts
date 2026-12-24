import crypto from "crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  extractParcelSnapshot,
  findShipmentForParcel,
  syncSendcloudParcelStatus,
} from "../../../lib/sendcloud-tracking"

export const AUTHENTICATE = false

type SendCloudShipmentService = {
  listShipments: (filters?: Record<string, unknown>) => Promise<
    Array<{
      id: string
      status: string
      order_id: string
      sendcloud_id?: string | null
      tracking_number?: string | null
      tracking_url?: string | null
      carrier?: string | null
      created_at?: string | Date | null
    }>
  >
  getShipmentByOrderId: (
    orderId: string
  ) => Promise<
    Array<{
      id: string
      status: string
      order_id: string
      sendcloud_id?: string | null
      tracking_number?: string | null
      tracking_url?: string | null
      carrier?: string | null
      created_at?: string | Date | null
    }>
  >
  updateShipmentStatus: (
    id: string,
    status: string,
    data: Record<string, unknown>
  ) => Promise<unknown>
}

const signaturesMatch = (expected: string, received: string) => {
  const expectedBuffer = Buffer.from(expected)
  const receivedBuffer = Buffer.from(received)
  if (expectedBuffer.length !== receivedBuffer.length) {
    return false
  }
  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
}

const rawBodyOf = (req: MedusaRequest) => {
  const raw = (req as MedusaRequest & { rawBody?: string | Buffer }).rawBody
  if (Buffer.isBuffer(raw)) {
    return raw
  }
  if (typeof raw === "string") {
    return raw
  }
  return JSON.stringify(req.body ?? {})
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const secret =
    process.env.SENDCLOUD_WEBHOOK_SECRET || process.env.SENDCLOUD_API_SECRET
  const signatureHeader = req.headers["sendcloud-signature"]
  const signature = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader

  if (!secret || !signature) {
    logger.warn("Sendcloud webhook signature missing")
    res.status(401).send("Unauthorized")
    return
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBodyOf(req))
    .digest("hex")

  if (!signaturesMatch(expected, signature)) {
    logger.warn("Sendcloud webhook signature verification failed")
    res.status(401).send("Unauthorized")
    return
  }

  const payload = req.body as {
    action?: string
    parcel?: {
      id?: number | string
      tracking_number?: string
      tracking_url?: string
      order_number?: string
      external_reference?: string
      external_order_id?: string
      is_return?: boolean
      carrier?: { name?: string }
      status?: { id?: number; message?: string }
    }
  }

  if (payload.action === "test_webhook" || payload.action === "integration_updated") {
    res.status(200).json({ message: "OK" })
    return
  }

  if (payload.action !== "parcel_status_changed" || !payload.parcel?.id) {
    res.status(400).json({ message: "Unsupported action" })
    return
  }

  try {
    const sendcloud = req.scope.resolve("sendcloud") as SendCloudShipmentService
    const shipment = await findShipmentForParcel(
      sendcloud,
      payload.parcel,
      req.scope
    )
    if (!shipment) {
      logger.warn(
        `Sendcloud webhook shipment not found: ${payload.parcel.id}`
      )
      res.status(404).json({ message: "Shipment not found" })
      return
    }

    const snapshot = extractParcelSnapshot(payload)
    await syncSendcloudParcelStatus(req.scope, shipment, {
      tracking_number:
        snapshot.tracking_number || payload.parcel.tracking_number || null,
      tracking_url: snapshot.tracking_url || payload.parcel.tracking_url || null,
      carrier: snapshot.carrier || payload.parcel.carrier?.name || null,
      parcel_id: String(payload.parcel.id),
      status_id: snapshot.status_id ?? payload.parcel.status?.id ?? null,
      is_return: snapshot.is_return || payload.parcel.is_return === true,
    })

    res.status(200).json({ message: "Webhook processed successfully" })
  } catch (error) {
    logger.error(
      "Failed to process Sendcloud webhook",
      error instanceof Error ? error : undefined
    )
    res.status(500).json({ message: "Internal server error" })
  }
}

import crypto from "crypto"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const AUTHENTICATE = false

const STATUS_MAP: Record<number, string> = {
  1: "created",
  2: "pending",
  3: "announced",
  4: "en_route_to_sorting_center",
  5: "delivered_at_sorting_center",
  6: "sorted",
  7: "en_route",
  8: "delivered",
  9: "exception",
  0: "unknown",
}

type SendCloudShipmentService = {
  listShipments: (
    filters: { sendcloud_id: string }
  ) => Promise<Array<{ id: string; status: string }>>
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
    const shipments = await sendcloud.listShipments({
      sendcloud_id: String(payload.parcel.id),
    })
    const shipment = shipments[0]
    if (!shipment) {
      logger.warn(
        `Sendcloud webhook shipment not found: ${payload.parcel.id}`
      )
      res.status(404).json({ message: "Shipment not found" })
      return
    }

    const statusId = payload.parcel.status?.id ?? 0
    const newStatus = STATUS_MAP[statusId] || "unknown"
    await sendcloud.updateShipmentStatus(shipment.id, newStatus, {
      tracking_number: payload.parcel.tracking_number,
      tracking_url: payload.parcel.tracking_url,
      carrier: payload.parcel.carrier?.name,
      sendcloud_response: payload.parcel,
      ...(newStatus === "delivered" ? { delivered_at: new Date() } : {}),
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

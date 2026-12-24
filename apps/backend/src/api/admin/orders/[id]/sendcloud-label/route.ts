import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { printSendcloudLabelWorkflow } from "../../../../../workflows/print-sendcloud-label"
import { SENDCLOUD_PROVIDER_ID } from "../../../../../lib/sendcloud-labels"

type SendcloudShipmentService = {
  getShipmentByOrderId: (orderId: string) => Promise<
    Array<{
      tracking_number?: string | null
      tracking_url?: string | null
      sendcloud_id?: string | null
    }>
  >
}

const labelErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) {
    return error.message
  }
  if (error && typeof error === "object") {
    const record = error as {
      message?: unknown
      errors?: Array<{ message?: unknown; error?: { message?: unknown } }>
    }
    if (typeof record.message === "string" && record.message) {
      return record.message
    }
    const nested =
      record.errors?.[0]?.error?.message ?? record.errors?.[0]?.message
    if (typeof nested === "string" && nested) {
      return nested
    }
  }
  return "Could not create the shipping label"
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "fulfillments.id",
      "fulfillments.provider_id",
      "fulfillments.data",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ],
    filters: { id: req.params.id },
  })
  const order = orders[0]
  if (!order) {
    res.status(404).json({ message: "Order not found" })
    return
  }

  const fulfillment = (order.fulfillments ?? []).find(
    (item) => item?.provider_id === SENDCLOUD_PROVIDER_ID
  )

  let trackingNumber =
    fulfillment?.labels?.[0]?.tracking_number ??
    (typeof fulfillment?.data?.tracking_number === "string"
      ? fulfillment.data.tracking_number
      : null)
  let trackingUrl =
    fulfillment?.labels?.[0]?.tracking_url ??
    (typeof fulfillment?.data?.tracking_url === "string"
      ? fulfillment.data.tracking_url
      : null)

  try {
    const sendcloud = req.scope.resolve("sendcloud") as SendcloudShipmentService
    const shipment = (await sendcloud.getShipmentByOrderId(order.id))[0]
    trackingNumber = trackingNumber || shipment?.tracking_number || null
    trackingUrl = trackingUrl || shipment?.tracking_url || null
  } catch {
    // Sendcloud plugin is optional when keys are missing.
  }

  res.json({
    can_print: !!fulfillment,
    has_label: !!trackingNumber,
    tracking_number: trackingNumber,
    tracking_url: trackingUrl,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  try {
    const { result } = await printSendcloudLabelWorkflow(req.scope).run({
      input: { order_id: req.params.id },
    })
    const pdf = Buffer.from(result.pdf_base64, "base64")
    const filename = `label-${req.params.id}.pdf`

    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`)
    res.setHeader("X-Sendcloud-Created", result.created ? "true" : "false")
    if (result.tracking_number) {
      res.setHeader("X-Tracking-Number", result.tracking_number)
    }
    res.send(pdf)
  } catch (error) {
    res.status(400).json({ message: labelErrorMessage(error) })
  }
}

import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import {
  activeSendcloudFulfillment,
  applyShipmentTracking,
} from "../lib/sendcloud-tracking"
import {
  sendcloudCustomsPayload,
  sendcloudOrderPatchFromCustoms,
  type CustomsOrder,
} from "../lib/sendcloud-customs"
import {
  createSendcloudLabel,
  downloadParcelLabel,
  findAnnouncedParcel,
  findSendcloudOrder,
  mapShippingMethodToOptionCode,
  parcelIdFromFulfillmentData,
  patchSendcloudOrder,
  resolveSendcloudIntegrationId,
  SENDCLOUD_PROVIDER_ID,
} from "../lib/sendcloud-labels"

type WorkflowInput = {
  order_id: string
}

type SendcloudShipment = {
  id: string
  order_id: string
  sendcloud_id?: string | null
  tracking_number?: string | null
  tracking_url?: string | null
  carrier?: string | null
  created_at?: string | Date | null
}

type SendcloudShipmentService = {
  getShipmentByOrderId: (orderId: string) => Promise<SendcloudShipment[]>
}

type OrderForLabel = CustomsOrder & {
  id: string
  display_id?: string | number | null
  fulfillments?: Array<{
    id: string
    provider_id?: string | null
    canceled_at?: string | Date | null
    data?: Record<string, unknown> | null
    labels?: Array<{
      tracking_number?: string | null
      tracking_url?: string | null
    }> | null
  }> | null
  shipping_methods?: Array<{
    data?: { id?: string | number | null } | null
  }> | null
}

export type PrintSendcloudLabelResult = {
  parcel_id: string
  tracking_number: string | null
  tracking_url: string | null
  carrier: string | null
  pdf_base64: string
  created: boolean
}

const persistLabelTracking = async (
  container: MedusaContainer,
  input: {
    shipment?: SendcloudShipment
    fulfillmentId: string
    fulfillmentData?: Record<string, unknown> | null
    tracking: {
      tracking_number: string | null
      tracking_url: string | null
      carrier: string | null
      parcel_id: string
    }
  }
) => {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as {
    error: (message: string, error?: Error) => void
  }
  try {
    if (input.shipment) {
      await applyShipmentTracking(
        container,
        input.shipment,
        input.tracking,
        "announced"
      )
      return
    }

    const fulfillmentModule = container.resolve(Modules.FULFILLMENT) as {
      updateFulfillment: (
        id: string,
        data: Record<string, unknown>
      ) => Promise<unknown>
    }
    await fulfillmentModule.updateFulfillment(input.fulfillmentId, {
      data: {
        ...(input.fulfillmentData ?? {}),
        parcel_id: input.tracking.parcel_id,
        tracking_number: input.tracking.tracking_number,
        tracking_url: input.tracking.tracking_url,
        carrier: input.tracking.carrier,
      },
    })
  } catch (error) {
    logger.error(
      "Sendcloud label was created, but tracking could not be saved",
      error instanceof Error ? error : undefined
    )
  }
}

const printSendcloudLabelStep = createStep(
  "print-sendcloud-label",
  async (order: OrderForLabel, { container }) => {
    const fulfillment = activeSendcloudFulfillment(order.fulfillments)
    if (!fulfillment) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Fulfill this order with Sendcloud before printing a label"
      )
    }

    let sendcloud: SendcloudShipmentService
    try {
      sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
    } catch {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Sendcloud is not configured"
      )
    }

    const shipments = await sendcloud.getShipmentByOrderId(order.id)
    const shipment = shipments[0]
    const storedParcelId =
      parcelIdFromFulfillmentData(fulfillment.data) ||
      (shipment?.tracking_number ? shipment.sendcloud_id : null)

    if (storedParcelId) {
      const existingPdf = await downloadParcelLabel(storedParcelId)
      if (existingPdf) {
        return new StepResponse<PrintSendcloudLabelResult>({
          parcel_id: storedParcelId,
          tracking_number:
            shipment?.tracking_number ||
            fulfillment.labels?.[0]?.tracking_number ||
            null,
          tracking_url:
            shipment?.tracking_url ||
            fulfillment.labels?.[0]?.tracking_url ||
            null,
          carrier: shipment?.carrier ?? null,
          pdf_base64: existingPdf.toString("base64"),
          created: false,
        })
      }
    }

    const announced = await findAnnouncedParcel({
      orderNumber: order.id,
      displayId: order.display_id,
    })
    if (announced?.parcel_id) {
      const existingPdf = await downloadParcelLabel(announced.parcel_id)
      if (existingPdf) {
        await persistLabelTracking(container, {
          shipment,
          fulfillmentId: fulfillment.id,
          fulfillmentData: fulfillment.data,
          tracking: {
            tracking_number: announced.tracking_number,
            tracking_url: announced.tracking_url,
            carrier: announced.carrier,
            parcel_id: announced.parcel_id,
          },
        })
        return new StepResponse<PrintSendcloudLabelResult>({
          parcel_id: announced.parcel_id,
          tracking_number: announced.tracking_number,
          tracking_url: announced.tracking_url,
          carrier: announced.carrier,
          pdf_base64: existingPdf.toString("base64"),
          created: false,
        })
      }
    }

    const incoming = await findSendcloudOrder({
      sendcloudId: shipment?.sendcloud_id,
      orderId: order.id,
      displayId: order.display_id,
    })
    if (!incoming?.id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Sendcloud order was not found. Fulfill the order first."
      )
    }

    const customs = sendcloudCustomsPayload({
      order,
      country: order.shipping_address?.country_code,
      province: order.shipping_address?.province,
    })
    await patchSendcloudOrder(
      String(incoming.id),
      sendcloudOrderPatchFromCustoms({
        sendcloudOrder: incoming,
        customs,
      })
    )

    const created = await createSendcloudLabel({
      integrationId: await resolveSendcloudIntegrationId(),
      orderId: order.id,
      shippingOptionCode: await mapShippingMethodToOptionCode(
        order.shipping_methods?.[0]?.data?.id
      ),
    })

    await persistLabelTracking(container, {
      shipment,
      fulfillmentId: fulfillment.id,
      fulfillmentData: fulfillment.data,
      tracking: {
        tracking_number: created.tracking_number,
        tracking_url: created.tracking_url,
        carrier: created.carrier,
        parcel_id: created.parcel_id,
      },
    })

    return new StepResponse<PrintSendcloudLabelResult>({
      parcel_id: created.parcel_id,
      tracking_number: created.tracking_number,
      tracking_url: created.tracking_url,
      carrier: created.carrier,
      pdf_base64: created.pdf.toString("base64"),
      created: true,
    })
  }
)

export const printSendcloudLabelWorkflow = createWorkflow(
  "print-sendcloud-label",
  (input: WorkflowInput) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "shipping_address.country_code",
        "shipping_address.province",
        "items.title",
        "items.quantity",
        "items.unit_price",
        "items.product_handle",
        "items.variant_sku",
        "items.variant.sku",
        "items.variant.hs_code",
        "items.variant.weight",
        "items.variant.origin_country",
        "items.variant.product.handle",
        "items.variant.product.hs_code",
        "items.variant.product.weight",
        "items.variant.product.origin_country",
        "items.product.handle",
        "items.product.hs_code",
        "items.product.weight",
        "items.product.origin_country",
        "fulfillments.id",
        "fulfillments.provider_id",
        "fulfillments.canceled_at",
        "fulfillments.data",
        "fulfillments.labels.tracking_number",
        "fulfillments.labels.tracking_url",
        "shipping_methods.data",
      ],
      filters: { id: input.order_id },
      options: { throwIfKeyNotFound: true },
    })

    const order = transform({ orders }, ({ orders }) => orders[0] as OrderForLabel)
    const label = printSendcloudLabelStep(order)
    return new WorkflowResponse(label)
  }
)

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  fetchSendcloudParcel,
  isSendcloudFulfillmentDelivered,
  syncSendcloudParcelStatus,
} from "../lib/sendcloud-tracking"

type SendcloudShipmentService = {
  listShipments: (filters?: Record<string, unknown>) => Promise<
    Array<{
      id: string
      order_id: string
      sendcloud_id?: string | null
      tracking_number?: string | null
      tracking_url?: string | null
      carrier?: string | null
      status?: string | null
      created_at?: string | Date | null
    }>
  >
}

export default async function syncSendcloudTracking(container: MedusaContainer) {
  if (!process.env.SENDCLOUD_API_KEY || !process.env.SENDCLOUD_API_SECRET) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const sendcloud = container.resolve("sendcloud") as SendcloudShipmentService
  const shipments = await sendcloud.listShipments({})

  for (const shipment of shipments) {
    try {
      if (await isSendcloudFulfillmentDelivered(container, shipment.order_id)) {
        continue
      }
      const parcel = await fetchSendcloudParcel(shipment.sendcloud_id)
      if (!parcel) {
        continue
      }
      await syncSendcloudParcelStatus(container, shipment, {
        tracking_number:
          parcel?.tracking_number || shipment.tracking_number || null,
        tracking_url: parcel?.tracking_url || shipment.tracking_url || null,
        carrier: parcel?.carrier || shipment.carrier || null,
        parcel_id: parcel?.parcel_id ?? null,
        status_id: parcel?.status_id ?? null,
        is_return: parcel?.is_return === true,
      })
    } catch (error) {
      logger.warn(
        `Sendcloud tracking sync failed for order ${shipment.order_id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      )
    }
  }
}

export const config = {
  name: "sync-sendcloud-tracking",
  schedule: "*/10 * * * *",
}

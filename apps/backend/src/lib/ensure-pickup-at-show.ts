import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  PICKUP_AT_SHOW_CODE,
  PICKUP_AT_SHOW_COUNTRIES,
  PICKUP_AT_SHOW_DATA,
  PICKUP_AT_SHOW_NAME,
  PICKUP_AT_SHOW_SET_NAME,
  PICKUP_AT_SHOW_ZONE_NAME,
} from "./pickup-at-show"
import { ensureZeroShippingTax } from "./shipping-tax"

type Query = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Array<Record<string, unknown>> }>
}

type Link = {
  create: (data: Record<string, Record<string, string>>) => Promise<unknown>
}

type FulfillmentSet = {
  id: string
  name?: string | null
  service_zones?: Array<{ id?: string; name?: string | null }> | null
}

export const ensurePickupAtShow = async (
  container: MedusaContainer,
  logger?: { info: (message: string) => void }
) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as Query
  const link = container.resolve(ContainerRegistrationKeys.LINK) as Link
  const fulfillment = container.resolve(Modules.FULFILLMENT) as {
    createFulfillmentSets: (data: {
      name: string
      type: "shipping"
      service_zones: Array<{
        name: string
        geo_zones: Array<{ country_code: string; type: "country" }>
      }>
    }) => Promise<FulfillmentSet>
  }

  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const stockLocationId = locations.find(
    (location) => location.name === "Amsterdam"
  )?.id
  if (typeof stockLocationId !== "string" || !stockLocationId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Stock location Amsterdam was not found"
    )
  }

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfileId = profiles[0]?.id
  if (typeof shippingProfileId !== "string" || !shippingProfileId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Shipping profile was not found"
    )
  }

  const { data: existingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "type.code", "data"],
  })
  const existingPickup = existingOptions.find((option) => {
    const code =
      option.type && typeof option.type === "object"
        ? (option.type as { code?: string }).code
        : undefined
    return code === PICKUP_AT_SHOW_CODE || option.name === PICKUP_AT_SHOW_NAME
  })
  if (existingPickup?.id) {
    logger?.info("Pick up at show shipping option already exists")
    await ensureZeroShippingTax(container, logger)
    return existingPickup.id
  }

  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: ["id", "name", "service_zones.id", "service_zones.name"],
  })
  let fulfillmentSet = fulfillmentSets.find(
    (set) => set.name === PICKUP_AT_SHOW_SET_NAME
  ) as FulfillmentSet | undefined

  if (!fulfillmentSet?.id) {
    fulfillmentSet = await fulfillment.createFulfillmentSets({
      name: PICKUP_AT_SHOW_SET_NAME,
      type: "shipping",
      service_zones: [
        {
          name: PICKUP_AT_SHOW_ZONE_NAME,
          geo_zones: PICKUP_AT_SHOW_COUNTRIES.map((country_code) => ({
            country_code,
            type: "country" as const,
          })),
        },
      ],
    })
  }

  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    })
  } catch (error) {
    logger?.info(
      `Pick up at show fulfillment set already linked: ${
        error instanceof Error ? error.message : "unknown"
      }`
    )
  }

  let serviceZoneId = fulfillmentSet.service_zones?.find(
    (zone) => zone.name === PICKUP_AT_SHOW_ZONE_NAME
  )?.id
  if (!serviceZoneId) {
    const { data: serviceZones } = await query.graph({
      entity: "service_zone",
      fields: ["id", "name", "fulfillment_set_id"],
    })
    serviceZoneId = serviceZones.find(
      (zone) =>
        zone.name === PICKUP_AT_SHOW_ZONE_NAME &&
        zone.fulfillment_set_id === fulfillmentSet?.id
    )?.id as string | undefined
  }
  if (!serviceZoneId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Pick up at show service zone was not created"
    )
  }

  const { result } = await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: PICKUP_AT_SHOW_NAME,
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: serviceZoneId,
        shipping_profile_id: shippingProfileId,
        data: PICKUP_AT_SHOW_DATA,
        type: {
          label: PICKUP_AT_SHOW_NAME,
          description: "Free pickup at an upcoming BARTEK show.",
          code: PICKUP_AT_SHOW_CODE,
        },
        prices: [{ currency_code: "eur", amount: 0 }],
        rules: [
          {
            attribute: "enabled_in_store",
            value: "true",
            operator: "eq",
          },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
    ],
  })

  await ensureZeroShippingTax(container, logger)
  logger?.info("Pick up at show shipping option created")
  return result[0]?.id
}

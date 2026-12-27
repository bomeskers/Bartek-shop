import { HttpTypes } from "@medusajs/types"
import type { Show } from "@lib/data/shows"

export const PICKUP_AT_SHOW_CODE = "pickup-at-show"
export const PICKUP_AT_SHOW_NAME = "Pick up at show"

export const PICKUP_SHOW_METADATA_KEYS = [
  "pickup_show_id",
  "pickup_show_datetime",
  "pickup_show_title",
  "pickup_show_venue",
  "pickup_show_city",
  "pickup_show_country",
] as const

export type PickupShow = {
  id: string
  datetime: string
  title: string
  venue: string
  city: string
  country: string
}

type ShippingOptionLike = {
  name?: string | null
  type?: { code?: string | null } | null
  data?: { pickup_at_show?: boolean | string | null } | null
}

export const isPickupAtShowOption = (
  option?: ShippingOptionLike | HttpTypes.StoreCartShippingOption | null
) => {
  if (!option) {
    return false
  }
  const data = option.data as
    | { pickup_at_show?: boolean | string | null }
    | null
    | undefined
  return (
    option.type?.code === PICKUP_AT_SHOW_CODE ||
    option.name === PICKUP_AT_SHOW_NAME ||
    data?.pickup_at_show === true ||
    data?.pickup_at_show === "true"
  )
}

export const pickupShowFromMetadata = (
  metadata?: Record<string, unknown> | null
): PickupShow | null => {
  const id = stringValue(metadata?.pickup_show_id)
  if (!id) {
    return null
  }

  return {
    id,
    datetime: stringValue(metadata?.pickup_show_datetime),
    title: stringValue(metadata?.pickup_show_title),
    venue: stringValue(metadata?.pickup_show_venue),
    city: stringValue(metadata?.pickup_show_city),
    country: stringValue(metadata?.pickup_show_country),
  }
}

export const pickupShowFromShow = (show: Show): PickupShow => ({
  id: show.id,
  datetime: show.datetime,
  title: show.title || show.venueName || "Show",
  venue: show.venueName,
  city: show.city,
  country: show.country,
})

export const pickupShowMetadata = (show: PickupShow | null) => {
  if (!show) {
    return Object.fromEntries(
      PICKUP_SHOW_METADATA_KEYS.map((key) => [key, ""])
    ) as Record<(typeof PICKUP_SHOW_METADATA_KEYS)[number], string>
  }

  return {
    pickup_show_id: show.id,
    pickup_show_datetime: show.datetime,
    pickup_show_title: show.title,
    pickup_show_venue: show.venue,
    pickup_show_city: show.city,
    pickup_show_country: show.country,
  }
}

export const formatPickupShow = (show: PickupShow | null) => {
  if (!show) {
    return ""
  }
  const place = [show.venue, show.city, show.country].filter(Boolean).join(", ")
  const name = show.title && show.title !== show.venue ? show.title : ""
  return [name, place].filter(Boolean).join(" · ")
}

export const isPickupOrder = (
  metadata?: Record<string, unknown> | null,
  shippingMethodName?: string | null
) =>
  Boolean(pickupShowFromMetadata(metadata)) ||
  shippingMethodName === PICKUP_AT_SHOW_NAME

const stringValue = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : ""

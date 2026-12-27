export const PICKUP_AT_SHOW_CODE = "pickup-at-show"
export const PICKUP_AT_SHOW_NAME = "Pick up at show"
export const PICKUP_AT_SHOW_SET_NAME = "BARTEK pick up at show"
export const PICKUP_AT_SHOW_ZONE_NAME = "Pick up at show"

export const PICKUP_AT_SHOW_DATA = {
  pickup_at_show: true,
}

export const PICKUP_SHOW_METADATA_KEYS = [
  "pickup_show_id",
  "pickup_show_datetime",
  "pickup_show_title",
  "pickup_show_venue",
  "pickup_show_city",
  "pickup_show_country",
] as const

export type PickupShowMetadataKey = (typeof PICKUP_SHOW_METADATA_KEYS)[number]

export const PICKUP_AT_SHOW_COUNTRIES = [
  "at",
  "be",
  "bg",
  "hr",
  "cy",
  "cz",
  "dk",
  "ee",
  "fi",
  "fr",
  "de",
  "gr",
  "hu",
  "ie",
  "it",
  "lv",
  "lt",
  "lu",
  "mt",
  "nl",
  "pl",
  "pt",
  "ro",
  "sk",
  "si",
  "es",
  "se",
  "gb",
  "no",
  "ch",
  "is",
  "us",
  "ca",
  "au",
  "nz",
  "jp",
  "br",
  "mx",
  "kr",
  "sg",
  "za",
  "tr",
] as const

export const isPickupAtShowCode = (code?: string | null) =>
  code === PICKUP_AT_SHOW_CODE

export const pickupShowFromMetadata = (
  metadata?: Record<string, unknown> | null
) => {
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

const stringValue = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : ""

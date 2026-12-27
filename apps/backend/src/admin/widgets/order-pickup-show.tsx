import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Container, Heading, Text } from "@medusajs/ui"

const stringValue = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : ""

const pickupShowFromMetadata = (metadata?: Record<string, unknown> | null) => {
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

const OrderPickupShowWidget = ({
  data,
}: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const pickupShow = pickupShowFromMetadata(
    (data.metadata ?? {}) as Record<string, unknown>
  )

  if (!pickupShow) {
    return <></>
  }

  const place = [pickupShow.venue, pickupShow.city, pickupShow.country]
    .filter(Boolean)
    .join(", ")

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Pick up at show</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Bring this order to the selected show.
        </Text>
      </div>
      <div className="px-6 py-4">
        {pickupShow.title ? <Text>{pickupShow.title}</Text> : null}
        {place ? (
          <Text size="small" className="text-ui-fg-subtle">
            {place}
          </Text>
        ) : null}
        {pickupShow.datetime ? (
          <Text size="small" className="text-ui-fg-subtle">
            {pickupShow.datetime.replace("T", " ")}
          </Text>
        ) : null}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  id: "order-pickup-show",
  zone: "order.details",
})

export default OrderPickupShowWidget

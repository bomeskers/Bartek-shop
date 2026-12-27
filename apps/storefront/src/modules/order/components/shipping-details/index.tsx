import { convertToLocale } from "@lib/util/money"
import {
  formatPickupShow,
  isPickupOrder,
  pickupShowFromMetadata,
} from "@lib/util/pickup-at-show"
import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@modules/common/components/ui"

import Divider from "@modules/common/components/divider"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
}

const trackingLinks = (order: HttpTypes.StoreOrder) => {
  const fulfillments = order.fulfillments ?? []
  const links: Array<{ number: string; url?: string | null }> = []

  for (const fulfillment of fulfillments) {
    const labels = (
      fulfillment as {
        labels?: Array<{
          tracking_number?: string | null
          tracking_url?: string | null
        }>
      }
    ).labels
    for (const label of labels ?? []) {
      if (label.tracking_number) {
        links.push({
          number: label.tracking_number,
          url: label.tracking_url,
        })
      }
    }

    const data = fulfillment.data as
      | { tracking_number?: string | null; tracking_url?: string | null }
      | null
      | undefined
    if (data?.tracking_number && !links.some((link) => link.number === data.tracking_number)) {
      links.push({
        number: data.tracking_number,
        url: data.tracking_url,
      })
    }
  }

  return links
}

const formatShowWhen = (datetime: string) => {
  const date = new Date(datetime)
  if (Number.isNaN(date.getTime())) {
    return datetime
  }
  return date.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const ShippingDetails = ({ order }: ShippingDetailsProps) => {
  const pickupShow = pickupShowFromMetadata(order.metadata)
  const pickup = isPickupOrder(
    order.metadata,
    (order.shipping_methods?.[0] as { name?: string } | undefined)?.name
  )

  return (
    <div>
      <Heading
        level="h2"
        className="order-section-heading flex flex-row text-3xl-regular my-6"
      >
        Delivery
      </Heading>
      <div className="grid grid-cols-1 gap-y-6 small:grid-cols-3 small:gap-x-8">
        <div
          className="flex min-w-0 flex-col break-words"
          data-testid="shipping-address-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">
            {pickup ? "Pick up at show" : "Shipping Address"}
          </Text>
          {pickup && pickupShow ? (
            <>
              <Text className="txt-medium text-ui-fg-subtle">
                {formatPickupShow(pickupShow)}
              </Text>
              {pickupShow.datetime ? (
                <Text className="txt-medium text-ui-fg-subtle">
                  {formatShowWhen(pickupShow.datetime)}
                </Text>
              ) : null}
            </>
          ) : (
            <>
              <Text className="txt-medium text-ui-fg-subtle">
                {order.shipping_address?.first_name}{" "}
                {order.shipping_address?.last_name}
              </Text>
              <Text className="txt-medium text-ui-fg-subtle">
                {order.shipping_address?.address_1}{" "}
                {order.shipping_address?.address_2}
              </Text>
              <Text className="txt-medium text-ui-fg-subtle">
                {order.shipping_address?.postal_code},{" "}
                {order.shipping_address?.city}
              </Text>
              <Text className="txt-medium text-ui-fg-subtle">
                {order.shipping_address?.country_code?.toUpperCase()}
              </Text>
            </>
          )}
        </div>

        <div
          className="flex min-w-0 flex-col break-words"
          data-testid="shipping-contact-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">Contact</Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {order.shipping_address?.phone}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle break-all">
            {order.email}
          </Text>
        </div>

        <div
          className="flex min-w-0 flex-col break-words"
          data-testid="shipping-method-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">Method</Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {(order.shipping_methods?.[0] as { name?: string })?.name} (
            {convertToLocale({
              amount: order.shipping_methods?.[0]?.total ?? 0,
              currency_code: order.currency_code,
            })}
            )
          </Text>
          {trackingLinks(order).map((tracking) => (
            <Text
              key={tracking.number}
              className="txt-medium text-ui-fg-subtle mt-2"
            >
              Track and trace:{" "}
              {tracking.url ? (
                <a
                  href={tracking.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {tracking.number}
                </a>
              ) : (
                tracking.number
              )}
            </Text>
          ))}
        </div>
      </div>
      <Divider />
    </div>
  )
}

export default ShippingDetails

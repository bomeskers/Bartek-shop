import { Button, Heading, Link, Section, Text } from "react-email"
import {
  EmailLayout,
  emailButtonStyle,
  emailHeadingStyle,
  emailMutedStyle,
  emailTextStyle,
} from "./layout"

export type OrderShippedEmailProps = {
  display_id?: number | string | null
  order_url: string
  tracking_number?: string | null
  tracking_url?: string | null
  carrier?: string | null
}

export const OrderShippedEmail = ({
  display_id,
  order_url,
  tracking_number,
  tracking_url,
  carrier,
}: OrderShippedEmailProps) => {
  const orderLabel = display_id ?? "your order"
  const trackHref = tracking_url || order_url

  return (
    <EmailLayout preview={`Your BARTEK order #${orderLabel} has shipped`}>
      <Heading as="h1" style={emailHeadingStyle}>
        Your order has been shipped
      </Heading>
      <Text style={emailTextStyle}>
        {`Order #${orderLabel} is on its way${carrier ? ` with ${carrier}` : ""}.`}
      </Text>
      {tracking_number ? (
        <Text style={emailTextStyle}>
          Track and trace:{" "}
          {tracking_url ? (
            <Link className="email-link" href={tracking_url} style={{ color: "#111111" }}>
              {tracking_number}
            </Link>
          ) : (
            tracking_number
          )}
        </Text>
      ) : (
        <Text style={emailMutedStyle}>
          A tracking code is not available yet. You can follow the order from
          the shop.
        </Text>
      )}
      <Section style={{ marginTop: "24px" }}>
        <Button className="email-button" href={trackHref} style={emailButtonStyle}>
          {tracking_url ? "Track shipment" : "View order"}
        </Button>
      </Section>
    </EmailLayout>
  )
}

export default OrderShippedEmail

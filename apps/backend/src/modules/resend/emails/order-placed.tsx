import {
  Button,
  Column,
  Heading,
  Img,
  Row,
  Section,
  Text,
} from "react-email"
import { pickupShowFromMetadata } from "../../../lib/pickup-at-show"
import { formatMoney } from "../../../lib/shop-email"
import {
  EmailLayout,
  emailButtonStyle,
  emailHeadingStyle,
  emailSectionHeadingStyle,
  emailTextStyle,
} from "./layout"

export type OrderEmailItem = {
  id?: string | null
  title?: string | null
  product_title?: string | null
  variant_title?: string | null
  thumbnail?: string | null
  quantity?: number | null
  unit_price?: number | null
  total?: number | null
}

export type OrderEmailAddress = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  postal_code?: string | null
  city?: string | null
  country_code?: string | null
}

export type OrderPlacedEmailProps = {
  order: {
    id: string
    display_id?: number | string | null
    created_at?: string | Date | null
    email?: string | null
    currency_code?: string | null
    total?: number | null
    item_total?: number | null
    shipping_total?: number | null
    discount_total?: number | null
    tax_total?: number | null
    items?: OrderEmailItem[] | null
    shipping_address?: OrderEmailAddress | null
    shipping_methods?: Array<{
      id?: string | null
      name?: string | null
      total?: number | null
    }> | null
    metadata?: Record<string, unknown> | null
  }
  order_url: string
}

const formatOrderDate = (value?: string | Date | null) => {
  if (!value) {
    return null
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export const OrderPlacedEmail = ({
  order,
  order_url,
}: OrderPlacedEmailProps) => {
  const currency = order.currency_code || "eur"
  const displayId = order.display_id ?? order.id
  const firstName = order.shipping_address?.first_name
  const orderDate = formatOrderDate(order.created_at)
  const money = (amount?: number | null) =>
    formatMoney(Number(amount ?? 0), currency)
  const pickupShow = pickupShowFromMetadata(order.metadata)

  return (
    <EmailLayout preview={`Thank you for your order from BARTEK`}>
      <Heading as="h1" style={emailHeadingStyle}>
        {firstName ? `Dear ${firstName},` : "Thank you for your order"}
      </Heading>
      <Text style={emailTextStyle}>
        Thank you for your order. Below you will find the details for your
        purchase.
      </Text>
      <Text style={{ ...emailTextStyle, marginBottom: "4px" }}>
        Order number: <strong>{displayId}</strong>
      </Text>
      {orderDate ? (
        <Text style={emailTextStyle}>
          Order date: <strong>{orderDate}</strong>
        </Text>
      ) : null}
      <Text style={emailTextStyle}>
        {pickupShow
          ? "We are getting your order ready for pickup at the show below."
          : "We are getting your order ready to be shipped. We will notify you when it has been sent."}
      </Text>

      <Heading
        as="h2"
        style={{ ...emailSectionHeadingStyle, marginTop: "24px" }}
      >
        Your Items
      </Heading>
      {(order.items ?? []).map((item, index) => {
        const title = item.product_title || item.title || "Item"
        const quantity = item.quantity ?? 1
        const lineTotal =
          item.total ?? Number(item.unit_price ?? 0) * Number(quantity)

        return (
          <Section
            key={item.id || `${title}-${index}`}
            style={{
              borderBottom: "1px solid #e5e7eb",
              padding: "16px 0",
            }}
          >
            <Row>
              {item.thumbnail ? (
                <Column style={{ width: "72px", verticalAlign: "top" }}>
                  <Img
                    src={item.thumbnail}
                    alt={title}
                    width="64"
                    height="64"
                    style={{
                      borderRadius: "8px",
                      display: "block",
                      objectFit: "cover",
                    }}
                  />
                </Column>
              ) : null}
              <Column
                style={{
                  verticalAlign: "top",
                  paddingLeft: item.thumbnail ? "16px" : 0,
                }}
              >
                <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
                  {title}
                </Text>
                {item.variant_title ? (
                  <Text
                    style={{
                      ...emailTextStyle,
                      color: "#4b5563",
                      fontSize: "12px",
                      margin: "0 0 4px",
                    }}
                  >
                    {item.variant_title}
                  </Text>
                ) : null}
                <Text
                  style={{
                    ...emailTextStyle,
                    fontSize: "12px",
                    margin: "0 0 4px",
                  }}
                >
                  {quantity} x {money(item.unit_price ?? lineTotal / quantity)}
                </Text>
                <Text
                  style={{
                    ...emailTextStyle,
                    fontWeight: 700,
                    margin: 0,
                  }}
                >
                  {money(lineTotal)}
                </Text>
              </Column>
            </Row>
          </Section>
        )
      })}

      <Section
        style={{
          marginTop: "8px",
          paddingTop: "16px",
        }}
      >
        <Row>
          <Column>
            <Text style={{ ...emailTextStyle, margin: "0 0 8px" }}>
              Subtotal (incl. VAT)
            </Text>
          </Column>
          <Column>
            <Text
              style={{
                ...emailTextStyle,
                margin: "0 0 8px",
                textAlign: "right",
              }}
            >
              {money(order.item_total)}
            </Text>
          </Column>
        </Row>
        {(order.shipping_methods ?? []).map((method, index) => (
          <Row key={method.id || `${method.name}-${index}`}>
            <Column>
              <Text style={{ ...emailTextStyle, margin: "0 0 8px" }}>
                {method.name || "Shipping"}
              </Text>
            </Column>
            <Column>
              <Text
                style={{
                  ...emailTextStyle,
                  margin: "0 0 8px",
                  textAlign: "right",
                }}
              >
                {money(method.total ?? order.shipping_total)}
              </Text>
            </Column>
          </Row>
        ))}
        {!order.shipping_methods?.length ? (
          <Row>
            <Column>
              <Text style={{ ...emailTextStyle, margin: "0 0 8px" }}>
                Shipping
              </Text>
            </Column>
            <Column>
              <Text
                style={{
                  ...emailTextStyle,
                  margin: "0 0 8px",
                  textAlign: "right",
                }}
              >
                {money(order.shipping_total)}
              </Text>
            </Column>
          </Row>
        ) : null}
        {Number(order.discount_total ?? 0) > 0 ? (
          <Row>
            <Column>
              <Text style={{ ...emailTextStyle, margin: "0 0 8px" }}>
                Discount
              </Text>
            </Column>
            <Column>
              <Text
                style={{
                  ...emailTextStyle,
                  margin: "0 0 8px",
                  textAlign: "right",
                }}
              >
                -{money(order.discount_total)}
              </Text>
            </Column>
          </Row>
        ) : null}
        <Row>
          <Column>
            <Text
              style={{
                ...emailTextStyle,
                fontWeight: 700,
                margin: "0 0 8px",
              }}
            >
              Total
            </Text>
          </Column>
          <Column>
            <Text
              style={{
                ...emailTextStyle,
                fontWeight: 700,
                margin: "0 0 8px",
                textAlign: "right",
              }}
            >
              {money(order.total)}
            </Text>
          </Column>
        </Row>
        <Row>
          <Column>
            <Text
              style={{
                ...emailTextStyle,
                fontStyle: "italic",
                margin: 0,
              }}
            >
              VAT Amount
            </Text>
          </Column>
          <Column>
            <Text
              style={{
                ...emailTextStyle,
                fontStyle: "italic",
                margin: 0,
                textAlign: "right",
              }}
            >
              {money(order.tax_total)}
            </Text>
          </Column>
        </Row>
      </Section>

      {pickupShow ? (
        <Section style={{ marginTop: "32px" }}>
          <Heading as="h2" style={emailSectionHeadingStyle}>
            Pick up at show
          </Heading>
          {pickupShow.title ? (
            <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
              {pickupShow.title}
            </Text>
          ) : null}
          {pickupShow.venue ? (
            <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
              {pickupShow.venue}
            </Text>
          ) : null}
          {pickupShow.city || pickupShow.country ? (
            <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
              {[pickupShow.city, pickupShow.country].filter(Boolean).join(", ")}
            </Text>
          ) : null}
          {pickupShow.datetime ? (
            <Text style={{ ...emailTextStyle, margin: 0 }}>
              {pickupShow.datetime.replace("T", " ")}
            </Text>
          ) : null}
        </Section>
      ) : order.shipping_address ? (
        <Section style={{ marginTop: "32px" }}>
          <Heading as="h2" style={emailSectionHeadingStyle}>
            Shipping Address
          </Heading>
          <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
            {order.shipping_address.first_name}{" "}
            {order.shipping_address.last_name}
          </Text>
          <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
            {order.shipping_address.address_1}
          </Text>
          {order.shipping_address.address_2 ? (
            <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
              {order.shipping_address.address_2}
            </Text>
          ) : null}
          <Text style={{ ...emailTextStyle, margin: "0 0 4px" }}>
            {order.shipping_address.postal_code} {order.shipping_address.city}
          </Text>
          <Text style={{ ...emailTextStyle, margin: 0 }}>
            {order.shipping_address.country_code?.toUpperCase()}
          </Text>
        </Section>
      ) : null}

      <Section style={{ marginTop: "32px" }}>
        <Button className="email-button" href={order_url} style={emailButtonStyle}>
          View order
        </Button>
      </Section>
    </EmailLayout>
  )
}

export default OrderPlacedEmail

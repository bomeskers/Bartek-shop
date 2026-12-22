import { Column, Heading, Img, Row, Section, Text } from "react-email"
import { formatMoney } from "../../../lib/shop-email"
import type { OrderEmailItem } from "./order-placed"
import {
  EmailLayout,
  emailHeadingStyle,
  emailMutedStyle,
  emailSectionHeadingStyle,
  emailTextStyle,
} from "./layout"

export type OrderCanceledEmailProps = {
  order: {
    id: string
    display_id?: number | string | null
    currency_code?: string | null
    total?: number | null
    items?: OrderEmailItem[] | null
    shipping_address?: {
      first_name?: string | null
    } | null
  }
}

export const OrderCanceledEmail = ({ order }: OrderCanceledEmailProps) => {
  const currency = order.currency_code || "eur"
  const displayId = order.display_id ?? order.id
  const firstName = order.shipping_address?.first_name
  const money = (amount?: number | null) =>
    formatMoney(Number(amount ?? 0), currency)

  return (
    <EmailLayout preview={`Your BARTEK order #${displayId} has been cancelled`}>
      <Heading as="h1" style={emailHeadingStyle}>
        {firstName ? `Dear ${firstName},` : "Your order has been cancelled"}
      </Heading>
      <Text style={emailTextStyle}>
        Order <strong>#{displayId}</strong> has been cancelled.
      </Text>
      <Text style={emailTextStyle}>
        If a payment was already taken, it will be refunded to the original
        payment method. Your bank may take a few business days to show the
        refund.
      </Text>

      {(order.items ?? []).length ? (
        <>
          <Heading
            as="h2"
            style={{ ...emailSectionHeadingStyle, marginTop: "24px" }}
          >
            Cancelled items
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
                      {quantity} x{" "}
                      {money(item.unit_price ?? lineTotal / quantity)}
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
          <Text
            style={{
              ...emailTextStyle,
              fontWeight: 700,
              marginTop: "16px",
            }}
          >
            Total {money(order.total)}
          </Text>
        </>
      ) : null}

      <Text style={emailMutedStyle}>
        If you have questions about this cancellation, reply to this email.
      </Text>
    </EmailLayout>
  )
}

export default OrderCanceledEmail

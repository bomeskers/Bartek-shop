import { render } from "@react-email/render"
import { EmailVerificationEmail } from "../emails/email-verification"
import { OrderCanceledEmail } from "../emails/order-canceled"
import { OrderPlacedEmail } from "../emails/order-placed"
import { OrderShippedEmail } from "../emails/order-shipped"
import { PasswordResetEmail } from "../emails/password-reset"

describe("shop email templates", () => {
  it("renders an order confirmation with the order number", async () => {
    const html = await render(
      OrderPlacedEmail({
        order_url: "http://localhost:8000/nl/order/order_1/confirmed",
        order: {
          id: "order_1",
          display_id: 7,
          currency_code: "eur",
          total: 20,
          items: [{ title: "Lighter", quantity: 1, total: 8 }],
        },
      })
    )
    expect(html).toContain("BARTEK")
    expect(html).toContain("bartek-logo-outline.png")
    expect(html).toContain("bartek-logo-white.png")
    expect(html).toContain("prefers-color-scheme: dark")
    expect(html).toContain("Thank you for your order")
    expect(html).toContain("7")
  })

  it("renders a shipping mail with a tracking link", async () => {
    const html = await render(
      OrderShippedEmail({
        display_id: 7,
        order_url: "http://localhost:8000/nl/order/order_1/confirmed",
        tracking_number: "3SBARTEK",
        tracking_url: "https://tracking.example/3SBARTEK",
        carrier: "PostNL",
      })
    )
    expect(html).toContain("3SBARTEK")
    expect(html).toContain("https://tracking.example/3SBARTEK")
  })

  it("renders a cancellation mail with the order number and refund note", async () => {
    const html = await render(
      OrderCanceledEmail({
        order: {
          id: "order_1",
          display_id: 7,
          currency_code: "eur",
          total: 20,
          items: [{ title: "Lighter", quantity: 1, total: 8 }],
          shipping_address: { first_name: "Alex" },
        },
      })
    )
    expect(html).toContain("Dear Alex")
    expect(html).toContain("#7")
    expect(html).toContain("has been cancelled")
    expect(html).toContain("refunded to the original")
    expect(html).toContain("Lighter")
    expect(html).not.toContain("View order")
  })

  it("renders verification and reset mails", async () => {
    const verification = await render(
      EmailVerificationEmail({
        verification_url: "http://localhost:8000/nl/verify-account?token=abc",
      })
    )
    const reset = await render(
      PasswordResetEmail({
        reset_url: "http://localhost:8000/nl/reset-password?token=abc",
      })
    )
    expect(verification).toContain("Verify your email")
    expect(reset).toContain("Reset password")
  })
})

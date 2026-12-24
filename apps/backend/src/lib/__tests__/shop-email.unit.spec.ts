import {
  adminResetPasswordUrl,
  emailIdempotencyKey,
  formatMoney,
  emailLogoDarkUrl,
  emailLogoUrl,
  notificationBcc,
  orderConfirmationBcc,
  storefrontPath,
} from "../shop-email"
import { withoutCustomerEmail } from "../sendcloud-email"
import { extractTracking } from "../sendcloud-tracking"

describe("shop email helpers", () => {
  it("builds storefront links with the default country", () => {
    process.env.STOREFRONT_URL = "http://localhost:8000"
    expect(storefrontPath("/verify-account?token=abc")).toBe(
      "http://localhost:8000/nl/verify-account?token=abc"
    )
  })

  it("builds a public logo URL from the storefront", () => {
    process.env.STOREFRONT_URL = "http://localhost:8000"
    expect(emailLogoUrl()).toBe(
      "http://localhost:8000/media/site/bartek-logo-outline.png"
    )
    expect(emailLogoDarkUrl()).toBe(
      "http://localhost:8000/media/site/bartek-logo-white.png"
    )
  })

  it("builds admin reset links", () => {
    expect(
      adminResetPasswordUrl(
        "http://localhost:9000",
        "/app",
        "tok",
        "a@b.c"
      )
    ).toBe("http://localhost:9000/app/reset-password?token=tok&email=a%40b.c")
  })

  it("creates stable idempotency keys", () => {
    expect(emailIdempotencyKey("order-placed", "order_1")).toBe(
      "order-placed-order_1"
    )
  })

  it("blind-copies order confirmations to the shop inboxes", () => {
    const previous = process.env.RESEND_ORDER_BCC_EMAIL
    try {
      delete process.env.RESEND_ORDER_BCC_EMAIL
      expect(orderConfirmationBcc("fan@example.com")).toEqual([
        "orders@bartekholland.com",
        "bartekholland@gmail.com",
      ])
      expect(orderConfirmationBcc("Orders@bartekholland.com")).toEqual([
        "bartekholland@gmail.com",
      ])
      expect(orderConfirmationBcc("BartekHolland@gmail.com")).toEqual([
        "orders@bartekholland.com",
      ])
      process.env.RESEND_ORDER_BCC_EMAIL =
        "orders@bartekholland.com, bartekholland@gmail.com"
      expect(orderConfirmationBcc("fan@example.com")).toEqual([
        "orders@bartekholland.com",
        "bartekholland@gmail.com",
      ])
      process.env.RESEND_ORDER_BCC_EMAIL = ""
      expect(orderConfirmationBcc("fan@example.com")).toBeUndefined()
    } finally {
      if (previous === undefined) {
        delete process.env.RESEND_ORDER_BCC_EMAIL
      } else {
        process.env.RESEND_ORDER_BCC_EMAIL = previous
      }
    }
  })

  it("reads BCC recipients from notification provider data", () => {
    expect(notificationBcc({ bcc: ["orders@bartekholland.com"] })).toEqual([
      "orders@bartekholland.com",
    ])
    expect(notificationBcc({ bcc: "orders@bartekholland.com" })).toEqual([
      "orders@bartekholland.com",
    ])
    expect(notificationBcc({})).toBeUndefined()
  })

  it("formats euro amounts", () => {
    expect(formatMoney(4.17, "eur")).toContain("4.17")
  })
})

describe("Sendcloud customer email", () => {
  it("strips the recipient email from parcel payloads", () => {
    expect(
      withoutCustomerEmail({
        name: "Alex",
        email: "fan@example.com",
        city: "Amsterdam",
      })
    ).toEqual({
      name: "Alex",
      city: "Amsterdam",
    })
  })
})

describe("extractTracking", () => {
  it("reads tracking from a Sendcloud parcel webhook", () => {
    expect(
      extractTracking({
        parcel: {
          id: 99,
          tracking_number: "3SBARTEK",
          tracking_url: "https://tracking.example/3SBARTEK",
          carrier: { name: "PostNL" },
        },
      })
    ).toEqual({
      tracking_number: "3SBARTEK",
      tracking_url: "https://tracking.example/3SBARTEK",
      carrier: "PostNL",
      parcel_id: "99",
    })
  })

  it("reads tracking from a nested v3 order payload", () => {
    expect(
      extractTracking({
        data: {
          parcels: [
            {
              tracking_number: "JVGL123",
              tracking_url: "https://tracking.example/JVGL123",
            },
          ],
        },
      }).tracking_number
    ).toBe("JVGL123")
  })
})

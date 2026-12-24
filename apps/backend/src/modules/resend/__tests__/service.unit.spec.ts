const send = jest.fn()

jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send },
  })),
}))

jest.mock("@react-email/render", () => ({
  render: jest.fn().mockResolvedValue("<p>Order confirmed</p>"),
}))

import ResendNotificationProviderService from "../service"

const logger = {
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}

describe("Resend notification provider", () => {
  beforeEach(() => {
    send.mockReset()
    send.mockResolvedValue({ data: { id: "email_1" }, error: null })
  })

  it("sends order confirmation BCC recipients to Resend", async () => {
    const service = new ResendNotificationProviderService(
      { logger: logger as never },
      { api_key: "re_test", from: "BARTEK <orders@bartekholland.com>" }
    )

    await service.send({
      to: "fan@example.com",
      channel: "email",
      template: "order-placed",
      data: { order: { display_id: 2 } },
      provider_data: {
        bcc: ["orders@bartekholland.com", "bartekholland@gmail.com"],
      },
    })

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["fan@example.com"],
        bcc: ["orders@bartekholland.com", "bartekholland@gmail.com"],
        subject: "BARTEK order #2 confirmed",
      })
    )
  })

  it("uses the cancellation subject for order-canceled", async () => {
    const service = new ResendNotificationProviderService(
      { logger: logger as never },
      { api_key: "re_test", from: "BARTEK <orders@bartekholland.com>" }
    )

    await service.send({
      to: "fan@example.com",
      channel: "email",
      template: "order-canceled",
      data: { order: { display_id: 2 } },
    })

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ["fan@example.com"],
        subject: "BARTEK order #2 cancelled",
      })
    )
  })

  it("omits BCC when the notification has none", async () => {
    const service = new ResendNotificationProviderService(
      { logger: logger as never },
      { api_key: "re_test", from: "BARTEK <orders@bartekholland.com>" }
    )

    await service.send({
      to: "fan@example.com",
      channel: "email",
      template: "email-verification",
      data: { verification_url: "http://localhost:8000/nl/verify-account" },
    })

    expect(send).toHaveBeenCalledWith(
      expect.not.objectContaining({
        bcc: expect.anything(),
      })
    )
  })
})

import MailchimpModuleService from "../service"
import { subscriberHash } from "../helpers"

const logger = {
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}

describe("MailchimpModuleService", () => {
  const originalFetch = global.fetch

  afterEach(() => {
    global.fetch = originalFetch
    jest.clearAllMocks()
  })

  const createService = () =>
    new MailchimpModuleService(
      { logger: logger as never },
      { api_key: "test-key-us21", audience_id: "aud_123" }
    )

  it("upserts a subscribed member", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({ id: "member_1", status: "subscribed" }),
    })
    global.fetch = fetchMock as never

    const result = await createService().upsertSubscribedMember({
      email: "Fan@Example.com",
      first_name: "Ada",
      last_name: "Lovelace",
    })

    expect(result).toEqual({
      id: "member_1",
      status: "subscribed",
      skipped: false,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(
      `https://us21.api.mailchimp.com/3.0/lists/aud_123/members/${subscriberHash("fan@example.com")}`
    )
    expect(init.method).toBe("PUT")
    expect(init.headers.Authorization).toBe("Bearer test-key-us21")
    expect(JSON.parse(init.body)).toMatchObject({
      email_address: "Fan@Example.com",
      status_if_new: "subscribed",
      tags: ["shop"],
    })
  })

  it("skips members that Mailchimp keeps in a compliance state", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: async () => ({ title: "Member In Compliance State" }),
    }) as never

    await expect(
      createService().upsertSubscribedMember({ email: "fan@example.com" })
    ).resolves.toMatchObject({ skipped: true, status: "skipped" })
    expect(logger.warn).toHaveBeenCalled()
  })
})

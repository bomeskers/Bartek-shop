import {
  buildMemberUpsertBody,
  isMailchimpComplianceError,
  isNewsletterOptIn,
  mailchimpDatacenter,
  subscriberHash,
} from "../helpers"

describe("mailchimp helpers", () => {
  it("reads the datacenter from the API key suffix", () => {
    expect(mailchimpDatacenter("abc123-us21")).toBe("us21")
  })

  it("rejects an API key without a datacenter suffix", () => {
    expect(() => mailchimpDatacenter("abc123")).toThrow(
      "MAILCHIMP_API_KEY must include a datacenter suffix"
    )
  })

  it("hashes the lowercase email for the member path", () => {
    expect(subscriberHash("Fan@Example.COM")).toBe(
      subscriberHash("fan@example.com")
    )
    expect(subscriberHash("fan@example.com")).toHaveLength(32)
  })

  it("treats checkout metadata as opt-in only when the flag is set", () => {
    expect(isNewsletterOptIn({ newsletter_opt_in: true })).toBe(true)
    expect(isNewsletterOptIn({ newsletter_opt_in: "true" })).toBe(true)
    expect(isNewsletterOptIn({ newsletter_opt_in: false })).toBe(false)
    expect(isNewsletterOptIn({})).toBe(false)
    expect(isNewsletterOptIn(null)).toBe(false)
  })

  it("builds a subscribed upsert body with names and the shop tag", () => {
    expect(
      buildMemberUpsertBody({
        email: " fan@example.com ",
        first_name: "Ada",
        last_name: "Lovelace",
      })
    ).toEqual({
      email_address: "fan@example.com",
      status_if_new: "subscribed",
      status: "subscribed",
      merge_fields: {
        FNAME: "Ada",
        LNAME: "Lovelace",
      },
      tags: ["shop"],
    })
  })

  it("omits empty merge fields", () => {
    expect(
      buildMemberUpsertBody({
        email: "fan@example.com",
        first_name: " ",
        last_name: null,
      }).merge_fields
    ).toBeUndefined()
  })

  it("detects Mailchimp compliance errors", () => {
    expect(
      isMailchimpComplianceError(400, {
        title: "Member In Compliance State",
      })
    ).toBe(true)
    expect(isMailchimpComplianceError(400, { title: "Invalid Resource" })).toBe(
      false
    )
    expect(isMailchimpComplianceError(500, { title: "compliance" })).toBe(false)
  })
})

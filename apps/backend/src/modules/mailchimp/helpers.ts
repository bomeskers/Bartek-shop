import { createHash } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

export const NEWSLETTER_OPT_IN_KEY = "newsletter_opt_in"
export const MAILCHIMP_SHOP_TAG = "shop"

export type MailchimpMemberInput = {
  email: string
  first_name?: string | null
  last_name?: string | null
}

export type MailchimpUpsertBody = {
  email_address: string
  status_if_new: "subscribed"
  status: "subscribed"
  merge_fields?: {
    FNAME?: string
    LNAME?: string
  }
  tags: string[]
}

export const mailchimpDatacenter = (apiKey: string) => {
  const datacenter = apiKey.split("-").pop()?.trim()
  if (!datacenter || datacenter === apiKey.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "MAILCHIMP_API_KEY must include a datacenter suffix"
    )
  }
  return datacenter
}

export const subscriberHash = (email: string) =>
  createHash("md5").update(email.trim().toLowerCase()).digest("hex")

export const isNewsletterOptIn = (metadata: unknown) => {
  if (!metadata || typeof metadata !== "object") {
    return false
  }
  const value = (metadata as Record<string, unknown>)[NEWSLETTER_OPT_IN_KEY]
  return value === true || value === "true" || value === "on"
}

export const buildMemberUpsertBody = (
  input: MailchimpMemberInput
): MailchimpUpsertBody => {
  const firstName = input.first_name?.trim()
  const lastName = input.last_name?.trim()
  const mergeFields = {
    ...(firstName ? { FNAME: firstName } : {}),
    ...(lastName ? { LNAME: lastName } : {}),
  }

  return {
    email_address: input.email.trim(),
    status_if_new: "subscribed",
    status: "subscribed",
    ...(Object.keys(mergeFields).length ? { merge_fields: mergeFields } : {}),
    tags: [MAILCHIMP_SHOP_TAG],
  }
}

export const isMailchimpComplianceError = (
  status: number,
  body: { title?: string; detail?: string } | null
) => {
  if (status !== 400) {
    return false
  }
  const text = `${body?.title ?? ""} ${body?.detail ?? ""}`.toLowerCase()
  return (
    text.includes("compliance") ||
    text.includes("unsubscribed") ||
    text.includes("forgotten")
  )
}

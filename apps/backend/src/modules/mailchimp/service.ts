import { MedusaError } from "@medusajs/framework/utils"
import type { Logger } from "@medusajs/framework/types"
import {
  buildMemberUpsertBody,
  isMailchimpComplianceError,
  mailchimpDatacenter,
  subscriberHash,
  type MailchimpMemberInput,
} from "./helpers"

export type MailchimpOptions = {
  api_key: string
  audience_id: string
}

type InjectedDependencies = {
  logger: Logger
}

type MailchimpErrorBody = {
  title?: string
  detail?: string
}

class MailchimpModuleService {
  private readonly logger: Logger
  private readonly options: MailchimpOptions
  private readonly datacenter: string

  constructor({ logger }: InjectedDependencies, options: MailchimpOptions) {
    this.logger = logger
    this.options = options
    this.datacenter = mailchimpDatacenter(options.api_key)
  }

  static validateOptions(options: Record<string, unknown>) {
    if (!options.api_key || typeof options.api_key !== "string") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "MAILCHIMP_API_KEY is required for the Mailchimp module"
      )
    }
    if (!options.audience_id || typeof options.audience_id !== "string") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "MAILCHIMP_AUDIENCE_ID is required for the Mailchimp module"
      )
    }
    mailchimpDatacenter(options.api_key)
  }

  async upsertSubscribedMember(input: MailchimpMemberInput) {
    const email = input.email.trim()
    if (!email) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "An email address is required to subscribe a Mailchimp member"
      )
    }

    const hash = subscriberHash(email)
    const url = `https://${this.datacenter}.api.mailchimp.com/3.0/lists/${this.options.audience_id}/members/${hash}`
    const response = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${this.options.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildMemberUpsertBody({ ...input, email })),
    })

    const payload = (await response.json().catch(() => null)) as
      | (MailchimpErrorBody & { id?: string; status?: string })
      | null

    if (response.ok) {
      return {
        id: payload?.id ?? hash,
        status: payload?.status ?? "subscribed",
        skipped: false,
      }
    }

    if (isMailchimpComplianceError(response.status, payload)) {
      this.logger.warn(
        `Mailchimp skipped a contact in a compliance state (${response.status})`
      )
      return {
        id: hash,
        status: "skipped",
        skipped: true,
      }
    }

    const detail = payload?.detail || payload?.title || response.statusText
    this.logger.error(`Mailchimp upsert failed: ${detail}`)
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Mailchimp upsert failed: ${detail}`
    )
  }
}

export default MailchimpModuleService

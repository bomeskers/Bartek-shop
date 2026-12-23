import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { MAILCHIMP_MODULE } from "../modules/mailchimp"
import { isNewsletterOptIn } from "../modules/mailchimp/helpers"
import type MailchimpModuleService from "../modules/mailchimp/service"

type WorkflowInput = {
  id: string
}

type SyncMemberInput = {
  email: string
  first_name?: string | null
  last_name?: string | null
}

type SyncMemberResult = {
  skipped: boolean
  reason?: string
  id?: string
  status?: string
}

const syncMailchimpMemberStep = createStep(
  "sync-mailchimp-member",
  async (input: SyncMemberInput, { container }) => {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

    let mailchimp: MailchimpModuleService
    try {
      mailchimp = container.resolve(MAILCHIMP_MODULE)
    } catch {
      logger.info("Mailchimp is not configured. Skipping audience sync.")
      return new StepResponse<SyncMemberResult>({
        skipped: true,
        reason: "not_configured",
      })
    }

    const result = await mailchimp.upsertSubscribedMember(input)
    return new StepResponse<SyncMemberResult>(result)
  }
)

export const syncOrderToMailchimpWorkflow = createWorkflow(
  "sync-order-to-mailchimp",
  (input: WorkflowInput) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: [
        "id",
        "email",
        "metadata",
        "shipping_address.first_name",
        "shipping_address.last_name",
      ],
      filters: { id: input.id },
      options: { throwIfKeyNotFound: true },
    })

    const synced = when(
      { orders },
      ({ orders }) =>
        !!orders[0]?.email && isNewsletterOptIn(orders[0]?.metadata)
    ).then(() => {
      const payload = transform({ orders }, ({ orders }) => {
        const order = orders[0]
        return {
          email: order.email!,
          first_name: order.shipping_address?.first_name,
          last_name: order.shipping_address?.last_name,
        }
      })
      return syncMailchimpMemberStep(payload)
    })

    return new WorkflowResponse({ synced })
  }
)

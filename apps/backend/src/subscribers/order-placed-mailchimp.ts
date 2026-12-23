import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { syncOrderToMailchimpWorkflow } from "../workflows/sync-order-to-mailchimp"

export default async function orderPlacedMailchimpHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!data.id) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    await syncOrderToMailchimpWorkflow(container).run({
      input: { id: data.id },
    })
  } catch (error) {
    logger.error(
      `Failed to sync order ${data.id} to Mailchimp: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { setLayoutConfigurationWorkflow } from "@medusajs/medusa/core-flows"
import {
  ORDER_DETAILS_ZONE,
  withLabelWidgetAboveMetadata,
} from "./order-label-layout"

type LayoutConfiguration = {
  user_id?: string | null
  configuration?: {
    widgets?: Record<string, { hidden?: boolean; section?: string; order?: number }>
  } | null
}

type SettingsLayoutService = {
  getSystemDefaultLayoutConfiguration: (
    zone: string
  ) => Promise<LayoutConfiguration | null>
  listLayoutConfigurations: (
    filters: Record<string, unknown>
  ) => Promise<LayoutConfiguration[]>
}

export const ensureOrderLabelLayout = async (container: MedusaContainer) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: users } = await query.graph({
    entity: "user",
    fields: ["id"],
  })
  const userId = users[0]?.id
  if (!userId) {
    return
  }

  const settings = container.resolve(Modules.SETTINGS) as SettingsLayoutService
  const currentDefault =
    await settings.getSystemDefaultLayoutConfiguration(ORDER_DETAILS_ZONE)
  const nextDefault = withLabelWidgetAboveMetadata(
    currentDefault?.configuration?.widgets
  )

  if (
    JSON.stringify(currentDefault?.configuration?.widgets ?? null) !==
    JSON.stringify(nextDefault)
  ) {
    await setLayoutConfigurationWorkflow(container).run({
      input: {
        zone: ORDER_DETAILS_ZONE,
        user_id: userId,
        is_default: true,
        configuration: { widgets: nextDefault },
      },
    })
  }

  const personal = await settings.listLayoutConfigurations({
    zone: ORDER_DETAILS_ZONE,
  })
  for (const configuration of personal) {
    if (!configuration.user_id) {
      continue
    }
    const nextPersonal = withLabelWidgetAboveMetadata(
      configuration.configuration?.widgets
    )
    if (
      JSON.stringify(configuration.configuration?.widgets ?? null) ===
      JSON.stringify(nextPersonal)
    ) {
      continue
    }
    await setLayoutConfigurationWorkflow(container).run({
      input: {
        zone: ORDER_DETAILS_ZONE,
        user_id: configuration.user_id,
        is_default: false,
        configuration: { widgets: nextPersonal },
      },
    })
  }
}

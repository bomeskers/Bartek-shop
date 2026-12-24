export const ORDER_DETAILS_ZONE = "order.details"
export const ORDER_LABEL_WIDGET_ID = "widget:order-sendcloud-label"

type WidgetPreference = {
  hidden?: boolean
  section?: string
  order?: number
}

const MAIN_BEFORE_LABEL = [
  "core:OrderActiveEditSection",
  "core:ActiveOrderClaimSection",
  "core:ActiveOrderExchangeSection",
  "core:ActiveOrderReturnSection",
  "core:OrderGeneralSection",
  "core:OrderSummarySection",
  "core:OrderPaymentSection",
  "core:OrderFulfillmentSection",
]

const MAIN_AFTER_LABEL = ["core:MetadataSection", "core:JsonViewSection"]

const SIDE_ENTRIES = [
  "core:OrderCustomerSection",
  "core:OrderActivitySection",
]

const defaultOrderDetailsLayout = (): Record<string, WidgetPreference> => {
  const widgets: Record<string, WidgetPreference> = {}
  MAIN_BEFORE_LABEL.forEach((id, index) => {
    widgets[id] = { section: "main", order: index }
  })
  widgets[ORDER_LABEL_WIDGET_ID] = {
    section: "main",
    order: MAIN_BEFORE_LABEL.length,
  }
  MAIN_AFTER_LABEL.forEach((id, index) => {
    widgets[id] = {
      section: "main",
      order: MAIN_BEFORE_LABEL.length + 1 + index,
    }
  })
  SIDE_ENTRIES.forEach((id, index) => {
    widgets[id] = { section: "side", order: index }
  })
  return widgets
}

export const isLabelWidgetAboveMetadata = (
  widgets?: Record<string, WidgetPreference> | null
) => {
  const labelOrder = widgets?.[ORDER_LABEL_WIDGET_ID]?.order
  const metadataOrder = widgets?.["core:MetadataSection"]?.order
  return (
    typeof labelOrder === "number" &&
    typeof metadataOrder === "number" &&
    labelOrder < metadataOrder
  )
}

export const withLabelWidgetAboveMetadata = (
  existing?: Record<string, WidgetPreference> | null
): Record<string, WidgetPreference> => {
  if (
    isLabelWidgetAboveMetadata(existing) ||
    typeof existing?.[ORDER_LABEL_WIDGET_ID]?.order === "number"
  ) {
    return { ...(existing ?? {}) }
  }

  const widgets = { ...(existing ?? {}) }
  const hasSavedOrder = Object.values(widgets).some(
    (preference) => typeof preference.order === "number"
  )
  if (!hasSavedOrder) {
    return defaultOrderDetailsLayout()
  }

  const metadataOrder = widgets["core:MetadataSection"]?.order
  if (typeof metadataOrder !== "number") {
    return {
      ...defaultOrderDetailsLayout(),
      ...widgets,
      [ORDER_LABEL_WIDGET_ID]: {
        ...(widgets[ORDER_LABEL_WIDGET_ID] ?? {}),
        section: "main",
        order: MAIN_BEFORE_LABEL.length,
      },
    }
  }

  for (const [id, preference] of Object.entries(widgets)) {
    if (
      id !== ORDER_LABEL_WIDGET_ID &&
      typeof preference.order === "number" &&
      preference.order >= metadataOrder
    ) {
      widgets[id] = { ...preference, order: preference.order + 1 }
    }
  }

  widgets[ORDER_LABEL_WIDGET_ID] = {
    ...(widgets[ORDER_LABEL_WIDGET_ID] ?? {}),
    section: "main",
    order: metadataOrder,
  }
  return widgets
}

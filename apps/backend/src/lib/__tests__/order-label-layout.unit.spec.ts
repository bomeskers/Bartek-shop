import {
  ORDER_LABEL_WIDGET_ID,
  isLabelWidgetAboveMetadata,
  withLabelWidgetAboveMetadata,
} from "../order-label-layout"

describe("order label layout", () => {
  it("places the shipping label above metadata by default", () => {
    const widgets = withLabelWidgetAboveMetadata()
    expect(isLabelWidgetAboveMetadata(widgets)).toBe(true)
    expect(widgets[ORDER_LABEL_WIDGET_ID]?.order).toBeLessThan(
      widgets["core:MetadataSection"]?.order ?? 0
    )
    expect(widgets["core:OrderFulfillmentSection"]?.order).toBeLessThan(
      widgets[ORDER_LABEL_WIDGET_ID]?.order ?? 0
    )
  })

  it("inserts the shipping label into an existing layout", () => {
    const widgets = withLabelWidgetAboveMetadata({
      "core:OrderFulfillmentSection": { section: "main", order: 3 },
      "core:MetadataSection": { section: "main", order: 4 },
      "core:JsonViewSection": { section: "main", order: 5 },
    })
    expect(widgets[ORDER_LABEL_WIDGET_ID]).toEqual({
      section: "main",
      order: 4,
    })
    expect(widgets["core:MetadataSection"]?.order).toBe(5)
    expect(widgets["core:JsonViewSection"]?.order).toBe(6)
  })

  it("leaves a layout alone after the shipping label has an order", () => {
    const existing = {
      [ORDER_LABEL_WIDGET_ID]: { section: "main", order: 9 },
      "core:MetadataSection": { section: "main", order: 4 },
    }
    expect(withLabelWidgetAboveMetadata(existing)).toEqual(existing)
  })
})

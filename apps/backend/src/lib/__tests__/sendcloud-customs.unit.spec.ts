import {
  countryRequiresState,
  isEuCountry,
  normalizeStateProvinceCode,
  sendcloudCustomsPayload,
  sendcloudOrderPatchFromCustoms,
} from "../sendcloud-customs"

const usOrder = {
  id: "order_us",
  display_id: 42,
  shipping_address: {
    country_code: "us",
    province: "NY",
  },
  items: [
    {
      title: "BARTEK T-shirt",
      quantity: 1,
      unit_price: 35,
      product_handle: "bartek-t-shirt",
      variant: {
        sku: "005-1",
        weight: 0.176,
        hs_code: "6109100010",
      },
    },
  ],
}

describe("sendcloud customs", () => {
  it("normalizes a US state to an ISO 3166-2 code", () => {
    expect(normalizeStateProvinceCode("US", "NY")).toBe("US-NY")
    expect(normalizeStateProvinceCode("us", "New York")).toBe("US-NY")
    expect(normalizeStateProvinceCode("US", "US-NY")).toBe("US-NY")
  })

  it("requires a state for the United States and not for the Netherlands", () => {
    expect(countryRequiresState("us")).toBe(true)
    expect(countryRequiresState("nl")).toBe(false)
    expect(isEuCountry("nl")).toBe(true)
    expect(isEuCountry("us")).toBe(false)
    expect(isEuCountry("gb")).toBe(false)
  })

  it("builds a non-EU payload with customs defaults", () => {
    const payload = sendcloudCustomsPayload({
      order: usOrder,
      country: "US",
      province: "NY",
    })

    expect(payload.state_province_code).toBe("US-NY")
    expect(payload.customs_details).toEqual({
      commercial_invoice_number: "42",
      shipment_type: "commercial_goods",
      export_type: "private",
    })
    expect(payload.items[0]).toMatchObject({
      name: "BARTEK T-shirt",
      quantity: 1,
      hs_code: "6109100010",
      country_of_origin: "NL",
      measurement: { weight: { value: 0.176, unit: "kg" } },
      unit_price: { value: 35, currency: "EUR" },
    })
  })

  it("keeps a legacy gram weight in kilograms for Sendcloud", () => {
    const payload = sendcloudCustomsPayload({
      order: {
        ...usOrder,
        items: [
          {
            ...usOrder.items[0],
            variant: {
              ...usOrder.items[0].variant,
              weight: 176,
            },
          },
        ],
      },
      country: "US",
      province: "NY",
    })

    expect(payload.items[0].measurement).toEqual({
      weight: { value: 0.176, unit: "kg" },
    })
  })

  it("omits customs details for an EU order", () => {
    const payload = sendcloudCustomsPayload({
      order: {
        id: "order_nl",
        display_id: 7,
        shipping_address: { country_code: "nl", province: "" },
        items: [
          {
            title: "BARTEK T-shirt",
            quantity: 1,
            unit_price: 35,
            product_handle: "bartek-t-shirt",
          },
        ],
      },
      country: "NL",
    })

    expect(payload.customs_details).toBeNull()
    expect(payload.state_province_code).toBeNull()
    expect(payload.items[0].hs_code).toBeUndefined()
    expect(payload.items[0].country_of_origin).toBeUndefined()
  })

  it("fails when a US order has no state", () => {
    expect(() =>
      sendcloudCustomsPayload({
        order: {
          ...usOrder,
          shipping_address: { country_code: "us", province: "" },
        },
        country: "US",
        province: "",
      })
    ).toThrow("A state or province is required for this destination")
  })

  it("fails when a non-EU item has no HS code", () => {
    expect(() =>
      sendcloudCustomsPayload({
        order: {
          id: "order_us",
          display_id: 42,
          shipping_address: { country_code: "us", province: "CA" },
          items: [
            {
              title: "Unknown product",
              quantity: 1,
              unit_price: 10,
              product_handle: "unknown-product",
              weight: 0.1,
            },
          ],
        },
        country: "US",
        province: "CA",
      })
    ).toThrow("HS code is required for Unknown product")
  })

  it("keeps existing Sendcloud item names when patching an order", () => {
    const customs = sendcloudCustomsPayload({
      order: usOrder,
      country: "US",
      province: "NY",
    })
    const patch = sendcloudOrderPatchFromCustoms({
      sendcloudOrder: {
        order_details: {
          order_items: [{ name: "BARTEK T-shirt - Small / Man", sku: "005-1" }],
        },
      },
      customs,
    })

    expect(patch.shipping_address).toEqual({ state_province_code: "US-NY" })
    expect(patch.customs_details?.commercial_invoice_number).toBe("42")
    expect(patch.order_details.order_items[0].name).toBe(
      "BARTEK T-shirt - Small / Man"
    )
    expect(patch.order_details.order_items[0].hs_code).toBe("6109100010")
  })

  it("upgrades a legacy 6-digit HS code to the 10-digit catalog code", () => {
    const payload = sendcloudCustomsPayload({
      order: {
        ...usOrder,
        items: [
          {
            ...usOrder.items[0],
            variant: {
              ...usOrder.items[0].variant,
              hs_code: "610910",
            },
          },
        ],
      },
      country: "US",
      province: "NY",
    })

    expect(payload.items[0].hs_code).toBe("6109100010")
  })

  it("matches parcel descriptions by SKU when item order differs", () => {
    const payload = sendcloudCustomsPayload({
      order: {
        id: "order_us",
        display_id: 4,
        shipping_address: { country_code: "us", province: "VT" },
        items: [
          {
            title: "BARTEK Lighter",
            quantity: 1,
            unit_price: 3,
            product_handle: "bartek-lighter",
            variant_sku: "004",
          },
          {
            title: "BARTEK T-shirt",
            quantity: 1,
            unit_price: 20,
            product_handle: "bartek-t-shirt",
            variant_sku: "005-5",
          },
        ],
      },
      parcelItems: [
        { description: "BARTEK T-shirt - Large / Man", product_id: "005-5" },
        { description: "BARTEK Lighter - BARTEK Lighter", product_id: "004" },
      ],
      country: "US",
      province: "VT",
    })

    expect(payload.items.map((item) => [item.sku, item.name, item.hs_code])).toEqual(
      [
        ["004", "BARTEK Lighter - BARTEK Lighter", "9613100000"],
        ["005-5", "BARTEK T-shirt - Large / Man", "6109100010"],
      ]
    )
  })

  it("matches patched Sendcloud names by SKU when item order differs", () => {
    const customs = sendcloudCustomsPayload({
      order: {
        id: "order_us",
        display_id: 4,
        shipping_address: { country_code: "us", province: "VT" },
        items: [
          {
            title: "BARTEK Lighter",
            quantity: 1,
            unit_price: 3,
            product_handle: "bartek-lighter",
            variant_sku: "004",
          },
          {
            title: "BARTEK T-shirt",
            quantity: 1,
            unit_price: 20,
            product_handle: "bartek-t-shirt",
            variant_sku: "005-5",
          },
        ],
      },
      country: "US",
      province: "VT",
    })
    const patch = sendcloudOrderPatchFromCustoms({
      sendcloudOrder: {
        order_details: {
          order_items: [
            { name: "BARTEK T-shirt - Large / Man", sku: "005-5" },
            { name: "BARTEK Lighter - BARTEK Lighter", sku: "004" },
          ],
        },
      },
      customs,
    })

    expect(
      patch.order_details.order_items.map((item) => [item.sku, item.name, item.hs_code])
    ).toEqual([
      ["004", "BARTEK Lighter - BARTEK Lighter", "9613100000"],
      ["005-5", "BARTEK T-shirt - Large / Man", "6109100010"],
    ])
  })
})

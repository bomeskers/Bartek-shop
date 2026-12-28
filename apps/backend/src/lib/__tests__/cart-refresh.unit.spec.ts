import { cartRefreshMode } from "../cart-refresh"

describe("cart refresh after adding an item", () => {
  it("skips checkout recalculations before a destination has been chosen", () => {
    expect(
      cartRefreshMode(
        { items: [{ tax_lines: [] }], shipping_methods: [], promotions: [] },
        false
      )
    ).toBe("none")
  })

  it.each([
    { shipping_address: { country_code: "nl" } },
    { items: [null, { tax_lines: [{ id: "tax_test" }] }] },
  ])("still calculates or clears item taxes: %j", (cart) => {
    expect(cartRefreshMode(cart, false)).toBe("tax")
  })

  it.each([
    { shipping_methods: [{ id: "sm_test" }] },
    { payment_collection: { id: "pay_test" } },
  ])("refreshes existing checkout data: %j", (cart) => {
    expect(cartRefreshMode(cart, false)).toBe("checkout")
  })

  it("keeps the full refresh for automatic and already-applied promotions", () => {
    expect(cartRefreshMode({}, true)).toBe("promotions")
    expect(
      cartRefreshMode(
        { promotions: [{ id: "promo_test" }], payment_collection: {} },
        false
      )
    ).toBe("promotions")
  })
})

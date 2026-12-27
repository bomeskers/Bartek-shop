import { preparePickupUpdate, type PickupInput } from "../cart-pickup"
import {
  PICKUP_AT_SHOW_NAME,
  PICKUP_SHOW_METADATA_KEYS,
} from "../pickup-at-show"

const input: PickupInput = {
  cart_id: "cart_test",
  sales_channel_ids: ["sc_test"],
  shipping_option_id: "so_pickup",
  show: {
    id: "show_2",
    datetime: "2030-05-01T20:00:00",
    title: "Concert",
    venue: "Paradiso",
    city: "Amsterdam",
    country: "NL",
  },
}
const cart = {
  id: input.cart_id,
  sales_channel_id: "sc_test",
  customer_id: "cus_test",
  customer: { has_account: false },
  metadata: { newsletter: true, pickup_show_id: "show_1" },
  shipping_methods: [
    { shipping_option_id: "so_pickup", name: PICKUP_AT_SHOW_NAME },
  ],
}

describe("pickup metadata", () => {
  it("preserves unrelated fields and skips an identical second write", () => {
    const { fields, updates } = preparePickupUpdate(cart, input)
    expect(fields.pickup_show_id).toBe("show_2")
    expect(updates[0].metadata).toEqual({ newsletter: true, ...fields })
    const saved = { ...cart, metadata: updates[0].metadata }
    expect(preparePickupUpdate(saved, input).updates).toEqual([])
  })

  it("clears all show fields only after switching to delivery", () => {
    const delivery = {
      ...cart,
      shipping_methods: [{ shipping_option_id: "so_post", name: "PostNL" }],
    }
    const clear = { ...input, shipping_option_id: "so_post", show: null }
    expect(() => preparePickupUpdate(cart, clear)).toThrow()
    expect(() => preparePickupUpdate(delivery, input)).toThrow()
    const { fields } = preparePickupUpdate(delivery, clear)
    for (const key of PICKUP_SHOW_METADATA_KEYS) expect(fields[key]).toBe("")
  })

  it("rejects completed, wrong-channel and other customers' carts", () => {
    const account = { ...cart, customer: { has_account: true } }
    expect(() => preparePickupUpdate(account, input)).toThrow()
    expect(() =>
      preparePickupUpdate(account, { ...input, customer_id: "cus_test" })
    ).not.toThrow()
    expect(() =>
      preparePickupUpdate({ ...cart, completed_at: new Date() }, input)
    ).toThrow()
    expect(() =>
      preparePickupUpdate(cart, { ...input, sales_channel_ids: ["other"] })
    ).toThrow()
  })
})

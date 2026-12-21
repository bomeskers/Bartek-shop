import {
  buildFlatShippingPrices,
  mailboxQuoteWeightGrams,
} from "../sendcloud-prices"

describe("buildFlatShippingPrices", () => {
  it("stores a single country as one EUR amount", () => {
    expect(
      buildFlatShippingPrices([{ country: "NL", amount: 4.17 }])
    ).toEqual([{ currency_code: "eur", amount: 4.17 }])
  })

  it("adds country rules and uses the highest amount as default", () => {
    expect(
      buildFlatShippingPrices([
        { country: "DE", amount: 9.73 },
        { country: "FR", amount: 12.94 },
      ])
    ).toEqual([
      { currency_code: "eur", amount: 12.94 },
      {
        currency_code: "eur",
        amount: 9.73,
        rules: [
          {
            attribute: "shipping_address.country_code",
            operator: "eq",
            value: "de",
          },
        ],
      },
      {
        currency_code: "eur",
        amount: 12.94,
        rules: [
          {
            attribute: "shipping_address.country_code",
            operator: "eq",
            value: "fr",
          },
        ],
      },
    ])
  })
})

describe("mailboxQuoteWeightGrams", () => {
  it("quotes inside the Sendcloud weight band", () => {
    expect(mailboxQuoteWeightGrams("0.001", "0.101")).toBe(51)
    expect(mailboxQuoteWeightGrams("0.101", "0.201")).toBe(151)
  })
})

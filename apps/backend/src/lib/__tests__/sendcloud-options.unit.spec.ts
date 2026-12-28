import {
  groupCountryQuotes,
  groupedOptionData,
  groupedOptionPrices,
  groupedOptionRules,
  priceSetPricesFromFlat,
  groupedOptionTypeCode,
  missingConfiguredGroups,
  parseGroupedSendcloudTypeCode,
  parseLegacySendcloudTypeCode,
  quotesFromExistingOptions,
} from "../sendcloud-options"

describe("Sendcloud option codes", () => {
  it("builds one type code per zone and method", () => {
    expect(groupedOptionTypeCode(10356, "Europa")).toBe("sendcloud-10356-europa")
  })

  it("parses grouped and per-country type codes", () => {
    expect(parseGroupedSendcloudTypeCode("sendcloud-10356-europa")).toEqual({
      methodId: 10356,
      zone: "europa",
    })
    expect(parseLegacySendcloudTypeCode("sendcloud-10356-europa-de")).toEqual({
      methodId: 10356,
      zone: "europa",
      country: "de",
    })
    expect(parseLegacySendcloudTypeCode("sendcloud-10356-europa")).toBeNull()
  })
})

describe("quotesFromExistingOptions", () => {
  it("reads per-country amounts and lets them override grouped prices", () => {
    expect(
      quotesFromExistingOptions([
        {
          name: "PostNL Parcel EU 0-2kg (Europa)",
          service_zone_id: "serzo_eu",
          service_zone: { name: "Europa" },
          type: { code: "sendcloud-10356-europa" },
          data: {
            id: "10356",
            name: "PostNL Parcel EU 0-2kg",
            carrier: "postnl",
            pack_type: "parcel",
            destination_countries: [{ iso_2: "DE" }, { iso_2: "FR" }],
          },
          prices: [
            { amount: 12.94, currency_code: "eur" },
            {
              amount: 8.5,
              currency_code: "eur",
              price_rules: [
                {
                  attribute: "shipping_address.country_code",
                  value: "de",
                },
              ],
            },
            {
              amount: 12.94,
              currency_code: "eur",
              price_rules: [
                {
                  attribute: "shipping_address.country_code",
                  value: "fr",
                },
              ],
            },
          ],
        },
        {
          name: "PostNL Parcel EU 0-2kg (DE)",
          service_zone_id: "serzo_eu",
          service_zone: { name: "Europa" },
          type: { code: "sendcloud-10356-europa-de" },
          data: {
            id: "10356",
            name: "PostNL Parcel EU 0-2kg",
            carrier: "postnl",
            pack_type: "parcel",
          },
          prices: [{ amount: 9.73, currency_code: "eur" }],
        },
      ])
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ country: "DE", amount: 9.73 }),
        expect.objectContaining({ country: "FR", amount: 12.94 }),
      ])
    )
  })
})

describe("groupCountryQuotes", () => {
  const quotes = [
    {
      zoneName: "Europa",
      zoneId: "serzo_eu",
      methodId: 10356,
      methodName: "PostNL Parcel EU 0-2kg",
      carrier: "postnl",
      packType: "parcel" as const,
      country: "FR",
      amount: 12.94,
    },
    {
      zoneName: "Europa",
      zoneId: "serzo_eu",
      methodId: 10356,
      methodName: "PostNL Parcel EU 0-2kg",
      carrier: "postnl",
      packType: "parcel" as const,
      country: "DE",
      amount: 9.73,
    },
    {
      zoneName: "Europa",
      zoneId: "serzo_eu",
      methodId: 29316,
      methodName: "PostNL Priority Letterbox Packet Tracked 0-0.1kg",
      carrier: "postnl",
      packType: "mailbox" as const,
      country: "DE",
      amount: 5.1,
      minWeightGrams: 1,
      maxWeightGrams: 101,
    },
  ]

  it("groups quotes by zone, method and pack type", () => {
    const groups = groupCountryQuotes(quotes)
    expect(groups).toHaveLength(2)
    expect(groups[0]).toMatchObject({
      methodId: 10356,
      quotes: [
        { country: "DE", amount: 9.73 },
        { country: "FR", amount: 12.94 },
      ],
    })
  })

  it("stores country prices as rules and keeps mailbox weight bounds", () => {
    const [parcel, mailbox] = groupCountryQuotes(quotes)
    expect(groupedOptionPrices(parcel)).toEqual([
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
    expect(priceSetPricesFromFlat(groupedOptionPrices(parcel))).toEqual([
      { currency_code: "eur", amount: 12.94 },
      {
        currency_code: "eur",
        amount: 9.73,
        rules: { "shipping_address.country_code": "de" },
      },
      {
        currency_code: "eur",
        amount: 12.94,
        rules: { "shipping_address.country_code": "fr" },
      },
    ])
    expect(groupedOptionData(parcel).destination_countries).toEqual([
      { iso_2: "DE" },
      { iso_2: "FR" },
    ])
    expect(groupedOptionRules(true, mailbox)).toEqual([
      { attribute: "enabled_in_store", value: "true", operator: "eq" },
      { attribute: "is_return", value: "false", operator: "eq" },
      { attribute: "pack_type", value: "mailbox", operator: "eq" },
      { attribute: "cart_weight", value: "1", operator: "gte" },
      { attribute: "cart_weight", value: "101", operator: "lte" },
    ])
  })

  it("reports configured methods that still need a Sendcloud quote", () => {
    expect(
      missingConfiguredGroups(quotes, [
        { zoneName: "Europa", methodId: 10356, packType: "parcel" },
        { zoneName: "Wereld", methodId: 84, packType: "parcel" },
      ])
    ).toEqual([{ zoneName: "Wereld", methodId: 84, packType: "parcel" }])
  })
})

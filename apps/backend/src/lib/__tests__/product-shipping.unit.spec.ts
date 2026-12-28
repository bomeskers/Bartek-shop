import {
  cartPackType,
  cartWeightGrams,
  catalogWeightKg,
  countrySupportsMailbox,
  effectivePackType,
  filterOptionsForCart,
  optionMatchesCart,
  PRODUCT_SHIPPING,
  shippingOptionsContextFromCart,
} from "../product-shipping"

const item = (handle: string, quantity = 1) => ({
  quantity,
  product_handle: handle,
})

describe("cartPackType", () => {
  it("uses mailbox for a single t-shirt", () => {
    expect(cartPackType([item("bartek-t-shirt")])).toBe("mailbox")
  })

  it("uses mailbox for lighters plus one t-shirt, cassette and 7 inch", () => {
    expect(
      cartPackType([
        item("bartek-lighter", 3),
        item("bartek-t-shirt-copy"),
        item("beach-ep-cassette"),
        item("bartek-sunken-eyes-summertime-7-vinyl"),
      ])
    ).toBe("mailbox")
  })

  it("uses parcel for 12 inch vinyl", () => {
    expect(cartPackType([item("bartek-bartek-12-vinyl")])).toBe("parcel")
  })

  it("uses parcel for a t-shirt plus 12 inch vinyl", () => {
    expect(
      cartPackType([item("bartek-t-shirt"), item("bartek-bartek-12-vinyl")])
    ).toBe("parcel")
  })

  it("uses parcel for two t-shirts", () => {
    expect(
      cartPackType([item("bartek-t-shirt"), item("bartek-t-shirt-copy")])
    ).toBe("parcel")
  })
})

describe("optionMatchesCart", () => {
  it("keeps mailbox options for mailbox carts inside the weight band", () => {
    expect(
      optionMatchesCart(
        { pack_type: "mailbox", min_weight: 101, max_weight: 200 },
        [item("bartek-t-shirt")]
      )
    ).toBe(true)
  })

  it("hides mailbox options for parcel carts", () => {
    expect(
      optionMatchesCart({ pack_type: "mailbox" }, [
        item("bartek-bartek-12-vinyl"),
      ])
    ).toBe(false)
  })

  it("hides parcel options for mailbox carts", () => {
    expect(
      optionMatchesCart({ pack_type: "parcel" }, [item("bartek-lighter")])
    ).toBe(false)
  })

  it("hides mailbox bands that do not match cart weight", () => {
    expect(
      optionMatchesCart(
        { pack_type: "mailbox", min_weight: 1, max_weight: 100 },
        [item("bartek-t-shirt")]
      )
    ).toBe(false)
  })

  it("does not offer mailbox shipping to Belgium or the United States", () => {
    expect(countrySupportsMailbox("be")).toBe(false)
    expect(countrySupportsMailbox("us")).toBe(false)
    expect(countrySupportsMailbox("nl")).toBe(true)
    expect(countrySupportsMailbox("de")).toBe(true)
  })

  it("falls back to parcel options when the country has no mailbox service", () => {
    expect(
      optionMatchesCart({ pack_type: "parcel" }, [item("bartek-t-shirt")], "be")
    ).toBe(true)
    expect(
      optionMatchesCart(
        {
          pack_type: "mailbox",
          destination_countries: [{ iso_2: "DE" }],
        },
        [item("bartek-t-shirt")],
        "be"
      )
    ).toBe(false)
  })

  it("falls back to parcel options for US mailbox carts", () => {
    expect(
      optionMatchesCart({ pack_type: "parcel" }, [item("bartek-t-shirt")], "us")
    ).toBe(true)
    expect(
      optionMatchesCart(
        {
          pack_type: "mailbox",
          destination_countries: [{ iso_2: "DE" }],
        },
        [item("bartek-t-shirt")],
        "us"
      )
    ).toBe(false)
  })

  it("hides DHL and DPD options", () => {
    expect(
      optionMatchesCart(
        { pack_type: "mailbox", carrier: "dpd" },
        [item("bartek-t-shirt")],
        "nl"
      )
    ).toBe(false)
    expect(
      optionMatchesCart(
        { pack_type: "parcel", carrier: "dhl" },
        [item("bartek-bartek-12-vinyl")],
        "nl"
      )
    ).toBe(false)
    expect(
      optionMatchesCart(
        { pack_type: "mailbox", carrier: "postnl" },
        [item("bartek-t-shirt")],
        "nl"
      )
    ).toBe(true)
  })

  it("keeps pick up at show for mailbox and parcel carts", () => {
    expect(
      optionMatchesCart({ pickup_at_show: true }, [item("bartek-t-shirt")], "nl")
    ).toBe(true)
    expect(
      optionMatchesCart(
        { pickup_at_show: true },
        [item("bartek-bartek-12-vinyl")],
        "us"
      )
    ).toBe(true)
  })

  it("keeps pick up at show when filtering mailbox and parcel options", () => {
    const pickup = { id: "pickup", data: { pickup_at_show: true } }
    const mailbox = {
      id: "mailbox",
      data: { pack_type: "mailbox", min_weight: 101, max_weight: 200 },
    }
    const parcel = { id: "parcel", data: { pack_type: "parcel" } }

    expect(
      filterOptionsForCart(
        [pickup, mailbox, parcel],
        [item("bartek-t-shirt")],
        "nl"
      ).map((option) => option.id)
    ).toEqual(["mailbox", "pickup"])
    expect(
      filterOptionsForCart(
        [pickup, mailbox, parcel],
        [item("bartek-bartek-12-vinyl")],
        "nl"
      ).map((option) => option.id)
    ).toEqual(["parcel", "pickup"])
  })

  it("hides parcel options that do not cover the destination country", () => {
    expect(
      optionMatchesCart(
        {
          pack_type: "parcel",
          destination_countries: [{ iso_2: "BE" }],
        },
        [item("bartek-bartek-12-vinyl")],
        "de"
      )
    ).toBe(false)
    expect(
      optionMatchesCart(
        {
          pack_type: "parcel",
          destination_countries: [{ iso_2: "BE" }],
        },
        [item("bartek-t-shirt")],
        "be"
      )
    ).toBe(true)
  })

  it("keeps a grouped parcel option for every destination in the zone", () => {
    const grouped = {
      pack_type: "parcel",
      carrier: "postnl",
      destination_countries: [{ iso_2: "DE" }, { iso_2: "FR" }, { iso_2: "BE" }],
    }
    expect(
      optionMatchesCart(grouped, [item("bartek-bartek-12-vinyl")], "de")
    ).toBe(true)
    expect(
      optionMatchesCart(grouped, [item("bartek-bartek-12-vinyl")], "us")
    ).toBe(false)
  })

  it("keeps only the Belgium parcel option for a Belgian cart", () => {
    const pickup = { id: "pickup", data: { pickup_at_show: true } }
    const europa = {
      id: "europa",
      data: {
        pack_type: "parcel",
        carrier: "postnl",
        destination_countries: [{ iso_2: "DE" }, { iso_2: "FR" }],
      },
    }
    const belgium = {
      id: "belgium",
      data: {
        pack_type: "parcel",
        carrier: "postnl",
        destination_countries: [{ iso_2: "BE" }],
      },
    }

    expect(
      filterOptionsForCart(
        [pickup, europa, belgium],
        [item("bartek-t-shirt")],
        "be"
      ).map((option) => option.id)
    ).toEqual(["belgium", "pickup"])
  })
})

describe("PRODUCT_SHIPPING", () => {
  it("stores catalog weights in kilograms", () => {
    expect(PRODUCT_SHIPPING["bartek-lighter"].weight).toBe(0.015)
    expect(PRODUCT_SHIPPING["bartek-t-shirt"].weight).toBe(0.176)
    expect(PRODUCT_SHIPPING["bartek-bartek-12-vinyl"].weight).toBe(0.194)
    expect(PRODUCT_SHIPPING["beach-ep-cassette"].weight).toBe(0.08)
  })

  it("stores HS codes for the catalog", () => {
    expect(PRODUCT_SHIPPING["bartek-t-shirt"].hs_code).toBe("6109100010")
    expect(PRODUCT_SHIPPING["bartek-t-shirt-copy"].hs_code).toBe("6109100010")
    expect(PRODUCT_SHIPPING["bartek-bartek-12-vinyl"].hs_code).toBe("8523809000")
    expect(PRODUCT_SHIPPING["bartek-sunken-eyes-summertime-7-vinyl"].hs_code).toBe(
      "8523809000"
    )
    expect(PRODUCT_SHIPPING["beach-ep-cassette"].hs_code).toBe("8523291900")
    expect(PRODUCT_SHIPPING["bartek-lighter"].hs_code).toBe("9613100000")
  })
})

describe("cartWeightGrams", () => {
  it("sums catalog weights in grams for shipping rules", () => {
    expect(
      cartWeightGrams([item("bartek-t-shirt"), item("bartek-lighter", 2)])
    ).toBe(206)
  })

  it("reads kilogram catalog weights and legacy gram weights", () => {
    expect(catalogWeightKg(0.015)).toBe(0.015)
    expect(catalogWeightKg(15)).toBe(0.015)
  })
})

describe("shippingOptionsContextFromCart", () => {
  it("exposes mailbox context for a Dutch t-shirt cart", () => {
    expect(
      shippingOptionsContextFromCart([item("bartek-t-shirt")], "NL")
    ).toEqual({
      country_code: "nl",
      pack_type: "mailbox",
      cart_weight: 176,
    })
  })

  it("falls back to parcel context when the country has no mailbox service", () => {
    expect(effectivePackType([item("bartek-t-shirt")], "be")).toBe("parcel")
    expect(
      shippingOptionsContextFromCart([item("bartek-t-shirt")], "US")
    ).toEqual({
      country_code: "us",
      pack_type: "parcel",
      cart_weight: 176,
    })
  })
})

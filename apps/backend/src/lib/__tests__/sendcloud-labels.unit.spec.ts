import {
  decodeLabelFile,
  isRetryableLabelError,
  parcelFromShipmentPayload,
  parseCreatedLabel,
  sendcloudErrorMessage,
  sendcloudV3BaseUrl,
  shippingOptionCodeFromCompat,
} from "../sendcloud-labels"
import { shipmentStatusUpdate } from "../sendcloud-tracking"

describe("sendcloud labels", () => {
  it("builds the v3 base URL from the v2 env default", () => {
    expect(sendcloudV3BaseUrl("https://panel.sendcloud.sc/api/v2")).toBe(
      "https://panel.sendcloud.sc/api/v3"
    )
  })

  it("reads a shipping option code from the compat payload", () => {
    expect(shippingOptionCodeFromCompat("postnl:standard")).toBe(
      "postnl:standard"
    )
    expect(shippingOptionCodeFromCompat("null")).toBeNull()
    expect(shippingOptionCodeFromCompat(null)).toBeNull()
  })

  it("parses a synchronous label response", () => {
    const pdf = Buffer.from("%PDF-label")
    expect(
      parseCreatedLabel({
        data: [
          {
            parcel_id: 420,
            tracking_number: "3SBARTEK",
            tracking_url: "https://tracking.example/3SBARTEK",
            ship_with: {
              properties: { shipping_option_code: "postnl:standard" },
            },
            label: {
              file: pdf.toString("base64"),
              mime_type: "application/pdf",
            },
          },
        ],
      })
    ).toEqual({
      parcel_id: "420",
      tracking_number: "3SBARTEK",
      tracking_url: "https://tracking.example/3SBARTEK",
      carrier: "postnl:standard",
      pdf,
      created: true,
    })
  })

  it("retries when Sendcloud has not prepared the incoming order yet", () => {
    expect(
      isRetryableLabelError(
        404,
        '{"errors":[{"code":"not_found_requested_orders"}]}'
      )
    ).toBe(true)
    expect(isRetryableLabelError(422, "invalid address")).toBe(false)
  })

  it("reads a Sendcloud error detail", () => {
    expect(
      sendcloudErrorMessage(
        422,
        '{"errors":[{"detail":"Postal code is invalid"}]}'
      )
    ).toBe("Sendcloud returned 422: Postal code is invalid")
  })

  it("reads an announced parcel from a shipment list", () => {
    expect(
      parcelFromShipmentPayload({
        data: [
          {
            carrier: { name: "PostNL" },
            parcels: [
              {
                id: 383707309,
                tracking_number: "3SBARTEK",
                tracking_url: "https://tracking.example/3SBARTEK",
              },
            ],
          },
        ],
      })
    ).toEqual({
      parcel_id: "383707309",
      tracking_number: "3SBARTEK",
      tracking_url: "https://tracking.example/3SBARTEK",
      carrier: "PostNL",
    })
  })

  it("skips a failed announcement and keeps the labelled parcel", () => {
    expect(
      parcelFromShipmentPayload({
        data: [
          {
            carrier: { name: "PostNL" },
            parcels: [
              {
                id: 769766640,
                tracking_number: "",
                status: { code: "ANNOUNCEMENT_FAILED", message: "Announcement failed" },
              },
            ],
          },
          {
            carrier: { name: "PostNL" },
            parcels: [
              {
                id: 769840750,
                tracking_number: "CX923186855NL",
                tracking_url: "https://tracking.example/CX923186855NL",
                status: { code: "READY_TO_SEND", message: "Ready to send" },
              },
            ],
          },
        ],
      })
    ).toEqual({
      parcel_id: "769840750",
      tracking_number: "CX923186855NL",
      tracking_url: "https://tracking.example/CX923186855NL",
      carrier: "PostNL",
    })
  })

  it("decodes a base64 label file", () => {
    expect(decodeLabelFile(Buffer.from("%PDF").toString("base64")).toString()).toBe(
      "%PDF"
    )
  })

  it("builds a Sendcloud shipment update with the shipment id", () => {
    expect(
      shipmentStatusUpdate("scship_123", "announced", {
        tracking_number: "3SBARTEK",
        tracking_url: "https://tracking.example/3SBARTEK",
        carrier: "PostNL",
        parcel_id: "769739972",
      })
    ).toEqual({
      id: "scship_123",
      status: "announced",
      tracking_number: "3SBARTEK",
      tracking_url: "https://tracking.example/3SBARTEK",
      carrier: "PostNL",
      sendcloud_id: "769739972",
    })
  })
})

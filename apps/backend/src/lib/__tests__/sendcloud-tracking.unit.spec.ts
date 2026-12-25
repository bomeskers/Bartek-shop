import {
  activeSendcloudFulfillment,
  extractParcelSnapshot,
  fulfillmentActionForSendcloudStatus,
  pluginShipmentStatus,
  sendcloudShipmentStatusName,
} from "../sendcloud-tracking"

describe("Sendcloud fulfillment status mapping", () => {
  it("keeps announced parcels unshipped", () => {
    expect(fulfillmentActionForSendcloudStatus(1000)).toBe("none")
    expect(fulfillmentActionForSendcloudStatus(1)).toBe("none")
    expect(fulfillmentActionForSendcloudStatus(13)).toBe("none")
    expect(fulfillmentActionForSendcloudStatus(999)).toBe("none")
  })

  it("marks a PostNL scan as shipped", () => {
    expect(fulfillmentActionForSendcloudStatus(22)).toBe("ship")
    expect(fulfillmentActionForSendcloudStatus(3)).toBe("ship")
    expect(fulfillmentActionForSendcloudStatus(91)).toBe("ship")
    expect(fulfillmentActionForSendcloudStatus(12)).toBe("ship")
  })

  it("does not treat a failed delivery attempt as delivered", () => {
    expect(fulfillmentActionForSendcloudStatus(8)).toBe("ship")
    expect(sendcloudShipmentStatusName(8)).toBe("delivery_attempt_failed")
  })

  it("marks delivered and service-point collection as delivered", () => {
    expect(fulfillmentActionForSendcloudStatus(11)).toBe("deliver")
    expect(fulfillmentActionForSendcloudStatus(93)).toBe("deliver")
  })

  it("reads status and return flags from a parcel webhook", () => {
    expect(
      extractParcelSnapshot({
        parcel: {
          id: 769739972,
          tracking_number: "3SYZXG7861731",
          tracking_url: "https://tracking.example/3SYZXG7861731",
          is_return: false,
          carrier: { name: "PostNL" },
          status: { id: 11, message: "Delivered" },
        },
      })
    ).toEqual({
      tracking_number: "3SYZXG7861731",
      tracking_url: "https://tracking.example/3SYZXG7861731",
      carrier: "PostNL",
      parcel_id: "769739972",
      status_id: 11,
      status_message: "Delivered",
      is_return: false,
    })
  })

  it("does not ship from tracking alone", () => {
    expect(fulfillmentActionForSendcloudStatus(null)).toBe("none")
    expect(
      extractParcelSnapshot({
        parcel: {
          id: 99,
          tracking_number: "3SBARTEK",
        },
      }).status_id
    ).toBeNull()
  })

  it("maps ready_to_send onto a plugin shipment status", () => {
    expect(sendcloudShipmentStatusName(1000)).toBe("ready_to_send")
    expect(pluginShipmentStatus("ready_to_send")).toBe("announced")
    expect(pluginShipmentStatus("being_announced")).toBe("pending")
    expect(pluginShipmentStatus("announcement_failed")).toBe("exception")
    expect(pluginShipmentStatus("cancelled")).toBe("exception")
  })

  it("uses the active Sendcloud fulfillment", () => {
    expect(
      activeSendcloudFulfillment([
        {
          id: "ful_canceled",
          provider_id: "sendcloud-fulfillment_sendcloud-fulfillment",
          canceled_at: "2026-12-24T13:34:40.496Z",
        },
        {
          id: "ful_active",
          provider_id: "sendcloud-fulfillment_sendcloud-fulfillment",
          canceled_at: null,
        },
      ])
    ).toEqual({
      id: "ful_active",
      provider_id: "sendcloud-fulfillment_sendcloud-fulfillment",
      canceled_at: null,
    })
  })
})

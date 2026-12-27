"use client"
import { Radio, RadioGroup } from "@headlessui/react"
import { setPickupShow, setShippingMethod } from "@lib/data/cart"
import { calculateShippingPrices } from "@lib/data/fulfillment"
import { trackAddShippingInfo } from "@lib/analytics/ecommerce"
import { convertToLocale } from "@lib/util/money"
import {
  formatPickupShow,
  isPickupAtShowOption,
  pickupShowFromMetadata,
  pickupShowFromShow,
} from "@lib/util/pickup-at-show"
import { CheckCircleSolid, Loader } from "@medusajs/icons"
import { useCheckoutCart, goToStep } from "../checkout-cart"
import ErrorMessage from "@modules/checkout/components/error-message"
import Divider from "@modules/common/components/divider"
import MedusaRadio from "@modules/common/components/radio"
import { Button, clx, Heading, Text } from "@modules/common/components/ui"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const formatShowWhen = (datetime: string) => {
  const [datePart, timePart = ""] = datetime.split("T")
  const [year, month, day] = datePart.split("-").map(Number)
  const [hour = "00", minute = "00"] = timePart.split(":")
  if (!year || !month || !day || !MONTHS[month - 1]) {
    return datetime
  }
  const hasTime = !(hour === "00" && minute.startsWith("00"))
  return [
    String(day).padStart(2, "0"),
    `${MONTHS[month - 1]} '${String(year).slice(-2)}`,
    hasTime ? `${hour.padStart(2, "0")}:${minute.slice(0, 2)}` : "",
  ]
    .filter(Boolean)
    .join(" ")
}

const Shipping = () => {
  const {
    cart,
    shippingMethods: availableShippingMethods,
    upcomingShows,
    updateCart,
    updatingCart,
    deliveryChoice,
    chooseDelivery,
    shippingPending,
    deliveryPending,
    deliveryConfirmed,
  } = useCheckoutCart()
  const [failedMethod, setFailedMethod] = useState<string | null>(null)
  const submitted = useRef(false)
  const pickupOption = availableShippingMethods?.find((method) =>
    isPickupAtShowOption(method)
  )
  const shippingMethods = availableShippingMethods?.filter(
    (method) => !isPickupAtShowOption(method)
  )
  const confirmedId = cart.shipping_methods?.at(-1)?.shipping_option_id
  const searchParams = useSearchParams()
  const router = useRouter()
  const step = searchParams.get("step")
  const isOpen = step === "delivery"
  const hasUpcomingShows = Boolean(upcomingShows?.length)
  const savedPickupShow = pickupShowFromMetadata(cart.metadata)
  const calculatedIds = shippingMethods
    ?.filter((option) => option.price_type === "calculated")
    .map((option) => option.id)
    .join(",")
  const quoteKey = JSON.stringify([
    cart.id,
    cart.region_id,
    cart.shipping_address,
    cart.currency_code,
    cart.items?.map(({ id, quantity, total }) => [id, quantity, total]),
    cart.promotions?.map(({ id }) => id),
    cart.discount_total,
    calculatedIds,
  ])
  const [quote, setQuote] = useState<{
    key: string
    prices: Record<string, number>
  } | null>(null)
  const prices = quote?.key === quoteKey ? quote.prices : null

  useEffect(() => {
    if (!isOpen || !calculatedIds || prices) return
    let cancelled = false
    calculateShippingPrices(calculatedIds.split(","))
      .catch(() => ({}))
      .then((prices) => {
        if (!cancelled) setQuote({ key: quoteKey, prices })
      })
    return () => {
      cancelled = true
    }
  }, [isOpen, calculatedIds, quoteKey, prices])

  const hasPrice = (id: string) => prices?.[id] != null
  const confirmed = availableShippingMethods?.find(
    (option) => option.id === confirmedId
  )
  const defaultId = shippingMethods?.find(
    (option) => option.price_type === "flat" || hasPrice(option.id)
  )?.id
  const shippingMethodId = deliveryChoice?.methodId ?? confirmed?.id ?? null
  const selected = availableShippingMethods?.find(
    (option) => option.id === shippingMethodId
  )
  const pickupSelected = Boolean(
    pickupOption && shippingMethodId === pickupOption.id
  )
  const selectedShowId = deliveryChoice?.showId ?? savedPickupShow?.id
  const selectedShow = upcomingShows?.find((show) => show.id === selectedShowId)
  const canContinue = Boolean(
    selected &&
      (deliveryPending || deliveryConfirmed) &&
      (pickupSelected ||
        selected.price_type !== "calculated" ||
        hasPrice(selected.id))
  )
  const failed = Boolean(failedMethod && failedMethod === shippingMethodId)

  const select = (methodId: string, showId = selectedShowId) => {
    setFailedMethod(null)
    chooseDelivery({ methodId, showId })
  }

  const handleSubmit = () => {
    if (!canContinue || !shippingMethodId) return
    select(shippingMethodId)
    submitted.current = true
    goToStep("payment")
  }

  useEffect(() => {
    if (isOpen && !shippingMethodId && defaultId) {
      chooseDelivery({ methodId: defaultId })
    }
  }, [chooseDelivery, defaultId, isOpen, shippingMethodId])

  // Keep just the latest choice while Medusa confirms the previous method.
  // Browsing shows never starts or restarts a shipping request.
  const showToSave =
    step === "payment" && pickupSelected ? selectedShow?.id : null
  const needsMetadata =
    !shippingPending &&
    deliveryPending &&
    (!pickupSelected || Boolean(showToSave))
  useEffect(() => {
    if (
      (!isOpen && step !== "payment") ||
      failed ||
      updatingCart ||
      !shippingMethodId ||
      (!shippingPending && !needsMetadata) ||
      !cart.email ||
      !cart.shipping_address?.address_1
    )
      return

    const timer = window.setTimeout(
      () => {
        void updateCart(async () => {
          if (shippingPending) return setShippingMethod(shippingMethodId)
          const metadata = await setPickupShow(
            shippingMethodId,
            showToSave ?? null
          )
          return { ...cart, metadata: { ...cart.metadata, ...metadata } }
        }).catch(() => setFailedMethod(shippingMethodId))
      },
      isOpen && shippingPending ? (confirmedId ? 150 : 400) : 0
    )

    return () => window.clearTimeout(timer)
  }, [
    cart,
    confirmedId,
    failed,
    isOpen,
    needsMetadata,
    shippingMethodId,
    shippingPending,
    showToSave,
    step,
    updateCart,
    updatingCart,
  ])

  useEffect(() => {
    if (step !== "payment") {
      submitted.current = false
    } else if (failed) {
      const url = new URL(window.location.href)
      url.searchParams.set("step", "delivery")
      window.history.replaceState(null, "", url)
    } else if (submitted.current && deliveryConfirmed && !updatingCart) {
      submitted.current = false
      trackAddShippingInfo(cart, selected?.name)
    }
  }, [cart, deliveryConfirmed, failed, selected?.name, step, updatingCart])

  const collapsedShow =
    pickupSelected && selectedShow ? pickupShowFromShow(selectedShow) : null

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          id="checkout-delivery"
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none":
                !isOpen && cart.shipping_methods?.length === 0,
            }
          )}
        >
          Delivery
          {!isOpen && deliveryConfirmed && <CheckCircleSolid color="#e23b16" />}
        </Heading>
        {!isOpen &&
          cart?.shipping_address &&
          cart?.billing_address &&
          cart?.email && (
            <Text>
              <button
                onClick={() => goToStep("delivery")}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                data-testid="edit-delivery-button"
              >
                Edit
              </button>
            </Text>
          )}
      </div>
      {isOpen ? (
        <>
          <div className="grid">
            <div className="flex flex-col">
              <span className="font-medium txt-medium text-ui-fg-base">
                Shipping method
              </span>
              <span className="mb-4 text-ui-fg-muted txt-medium">
                How would you like your order delivered?
              </span>
            </div>
            <div data-testid="delivery-options-container">
              <div className="pb-8 md:pt-0 pt-2">
                <RadioGroup
                  value={shippingMethodId}
                  onChange={(id) => id && select(id)}
                >
                  {shippingMethods?.map((option) => {
                    const isDisabled =
                      option.price_type === "calculated" && !hasPrice(option.id)

                    return (
                      <Radio
                        key={option.id}
                        value={option.id}
                        data-testid="delivery-option-radio"
                        disabled={isDisabled}
                        className={clx(
                          "flex items-center justify-between text-small-regular cursor-pointer py-4 border rounded-rounded px-8 mb-2 hover:shadow-borders-interactive-with-active",
                          {
                            "border-ui-border-interactive":
                              option.id === shippingMethodId,
                            "hover:shadow-brders-none cursor-not-allowed":
                              isDisabled,
                          }
                        )}
                      >
                        <div className="flex items-center gap-x-4">
                          <MedusaRadio
                            checked={option.id === shippingMethodId}
                          />
                          <span className="text-base-regular">
                            {option.name}
                          </span>
                        </div>
                        <span className="justify-self-end text-ui-fg-base">
                          {option.price_type === "flat" ? (
                            convertToLocale({
                              amount: option.amount!,
                              currency_code: cart?.currency_code,
                            })
                          ) : prices?.[option.id] != null ? (
                            convertToLocale({
                              amount: prices[option.id],
                              currency_code: cart?.currency_code,
                            })
                          ) : !prices ? (
                            <Loader />
                          ) : (
                            "-"
                          )}
                        </span>
                      </Radio>
                    )
                  })}
                  {pickupOption ? (
                    <Radio
                      value={pickupOption.id}
                      data-testid="delivery-option-radio"
                      disabled={!hasUpcomingShows}
                      className={clx(
                        "flex items-center justify-between text-small-regular cursor-pointer py-4 border rounded-rounded px-8 mb-2 hover:shadow-borders-interactive-with-active",
                        {
                          "border-ui-border-interactive": pickupSelected,
                          "hover:shadow-brders-none cursor-not-allowed":
                            !hasUpcomingShows,
                        }
                      )}
                    >
                      <div className="flex items-center gap-x-4">
                        <MedusaRadio checked={pickupSelected} />
                        <span className="text-base-regular">
                          Pick up at show
                        </span>
                      </div>
                      <span className="justify-self-end text-ui-fg-base">
                        {hasUpcomingShows
                          ? convertToLocale({
                              amount: pickupOption.amount ?? 0,
                              currency_code: cart?.currency_code,
                            })
                          : upcomingShows
                          ? "No upcoming shows"
                          : "Loading shows..."}
                      </span>
                    </Radio>
                  ) : null}
                </RadioGroup>
                {!availableShippingMethods?.length && (
                  <button type="button" onClick={() => router.refresh()}>
                    No delivery options available. Try again
                  </button>
                )}
                {prices &&
                  shippingMethods?.some(
                    (option) =>
                      option.price_type === "calculated" && !hasPrice(option.id)
                  ) && (
                    <button type="button" onClick={() => setQuote(null)}>
                      Some delivery prices are unavailable. Try again
                    </button>
                  )}
              </div>
            </div>
          </div>

          {pickupSelected && upcomingShows && hasUpcomingShows && (
            <div className="grid">
              <div className="flex flex-col">
                <span className="font-medium txt-medium text-ui-fg-base">
                  Show
                </span>
                <span className="mb-4 text-ui-fg-muted txt-medium">
                  Choose a show and come to our merchandise stand. We will have
                  your order packed and ready.
                </span>
              </div>
              <div data-testid="pickup-show-options-container">
                <div className="pb-8 md:pt-0 pt-2">
                  <RadioGroup
                    value={selectedShowId ?? ""}
                    onChange={(id) =>
                      shippingMethodId && select(shippingMethodId, id)
                    }
                  >
                    {upcomingShows.map((show) => {
                      const name = show.title || show.venueName || "Show"
                      const venue =
                        show.venueName &&
                        show.venueName.toLowerCase() !== name.toLowerCase()
                          ? show.venueName
                          : null
                      const place = [venue, show.city, show.country]
                        .filter(Boolean)
                        .join(", ")

                      return (
                        <Radio
                          key={show.id}
                          value={show.id}
                          data-testid="pickup-show-option-radio"
                          className={clx(
                            "flex items-center justify-between text-small-regular cursor-pointer py-4 border rounded-rounded px-8 mb-2 hover:shadow-borders-interactive-with-active",
                            {
                              "border-ui-border-interactive":
                                show.id === selectedShowId,
                            }
                          )}
                        >
                          <div className="flex items-center gap-x-4">
                            <MedusaRadio checked={show.id === selectedShowId} />
                            <div className="flex flex-col">
                              <span className="text-base-regular">{name}</span>
                              <span className="text-base-regular text-ui-fg-muted">
                                {[formatShowWhen(show.datetime), place]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </div>
                          </div>
                        </Radio>
                      )
                    })}
                  </RadioGroup>
                </div>
              </div>
            </div>
          )}

          <div>
            <ErrorMessage
              error={
                failed ? "Could not save delivery. Please try again." : null
              }
              data-testid="delivery-option-error-message"
            />
            <Button
              size="large"
              className="mt"
              onClick={handleSubmit}
              disabled={!canContinue}
              data-testid="submit-delivery-option-button"
            >
              Continue to payment
            </Button>
          </div>
        </>
      ) : (
        <div>
          <div className="text-small-regular">
            {selected && (
              <div className="flex flex-col">
                <Text className="txt-medium-plus text-ui-fg-base mb-1">
                  Method
                </Text>
                <Text className="txt-medium text-ui-fg-subtle">
                  {selected.name}{" "}
                  <span
                    className={clx("inline-block", {
                      invisible: shippingPending,
                    })}
                  >
                    {convertToLocale({
                      amount: shippingPending
                        ? selected.amount ?? prices?.[selected.id] ?? 0
                        : cart.shipping_methods?.at(-1)?.total ??
                          cart.shipping_methods?.at(-1)?.amount ??
                          0,
                      currency_code: cart?.currency_code,
                    })}
                  </span>
                </Text>
                {collapsedShow ? (
                  <Text className="txt-medium text-ui-fg-subtle mt-1">
                    {formatPickupShow(collapsedShow)}
                    {collapsedShow.datetime
                      ? ` · ${formatShowWhen(collapsedShow.datetime)}`
                      : ""}
                  </Text>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
      <Divider />
    </div>
  )
}

export default Shipping

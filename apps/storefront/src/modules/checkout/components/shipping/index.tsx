"use client"
import { Radio, RadioGroup } from "@headlessui/react"
import { setPickupShow, setShippingMethod } from "@lib/data/cart"
import type { Show } from "@lib/data/shows"
import { calculatePriceForShippingOption } from "@lib/data/fulfillment"
import { trackAddShippingInfo } from "@lib/analytics/ecommerce"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import {
  formatPickupShow,
  isPickupAtShowOption,
  pickupShowFromMetadata,
  pickupShowFromShow,
} from "@lib/util/pickup-at-show"
import { CheckCircleSolid, Loader } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import Divider from "@modules/common/components/divider"
import MedusaRadio from "@modules/common/components/radio"
import { Button, clx, Heading, Text } from "@modules/common/components/ui"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

type ShippingProps = {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[] | null
  upcomingShows: Show[]
}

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

const Shipping: React.FC<ShippingProps> = ({
  cart,
  availableShippingMethods,
  upcomingShows,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingPrices, setIsLoadingPrices] = useState(true)

  const [calculatedPricesMap, setCalculatedPricesMap] = useState<
    Record<string, number>
  >({})
  const [error, setError] = useState<string | null>(null)
  const pickupOption = availableShippingMethods?.find((method) =>
    isPickupAtShowOption(method)
  )
  const shippingMethods = availableShippingMethods?.filter(
    (method) => !isPickupAtShowOption(method)
  )
  const defaultShippingMethodId = shippingMethods?.[0]?.id ?? null
  const cartShippingOptionId =
    cart.shipping_methods?.at(-1)?.shipping_option_id || null
  const cartHasPaidShipping = Boolean(
    shippingMethods?.some((method) => method.id === cartShippingOptionId)
  )
  const [shippingMethodId, setShippingMethodId] = useState<string | null>(
    cartHasPaidShipping
      ? cartShippingOptionId
      : defaultShippingMethodId || cartShippingOptionId
  )
  const [confirmedShippingMethods, setConfirmedShippingMethods] = useState(
    cart.shipping_methods
  )
  const [pendingShowId, setPendingShowId] = useState<string | null>(null)
  const appliedDeliveryDefault = useRef(false)

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "delivery"
  const hasUpcomingShows = upcomingShows.length > 0
  const pickupSelected = Boolean(
    pickupOption && shippingMethodId === pickupOption.id
  )
  const savedPickupShow = pickupShowFromMetadata(cart.metadata)
  const selectedShowId =
    pendingShowId ??
    (savedPickupShow &&
    upcomingShows.some((show) => show.id === savedPickupShow.id)
      ? savedPickupShow.id
      : null)
  const selectedShow = useMemo(
    () => upcomingShows.find((show) => show.id === selectedShowId) ?? null,
    [selectedShowId, upcomingShows]
  )
  const confirmedMethodId =
    confirmedShippingMethods?.at(-1)?.shipping_option_id ?? null
  const confirmedPickup = Boolean(
    pickupOption && confirmedMethodId === pickupOption.id
  )
  const confirmedShipping = Boolean(
    shippingMethods?.some((option) => option.id === confirmedMethodId)
  )
  const canContinue =
    confirmedShipping ||
    (confirmedPickup &&
      Boolean(selectedShow) &&
      savedPickupShow?.id === selectedShow?.id)

  useEffect(() => {
    setIsLoadingPrices(true)

    if (shippingMethods?.length) {
      const promises = shippingMethods
        .filter((sm) => sm.price_type === "calculated")
        .map((sm) => calculatePriceForShippingOption(sm.id, cart.id))

      if (promises.length) {
        Promise.allSettled(promises).then((res) => {
          const pricesMap: Record<string, number> = {}
          res
            .filter((r) => r.status === "fulfilled")
            .forEach((p) => {
              if (p.value?.id) {
                pricesMap[p.value.id] = p.value.amount ?? 0
              }
            })

          setCalculatedPricesMap(pricesMap)
          setIsLoadingPrices(false)
        })
      } else {
        setIsLoadingPrices(false)
      }
    } else {
      setIsLoadingPrices(false)
    }
  }, [availableShippingMethods])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleSubmit = () => {
    const selected = availableShippingMethods?.find(
      (method) => method.id === shippingMethodId
    )
    trackAddShippingInfo(cart, selected?.name)
    router.push(pathname + "?step=payment", { scroll: false })
  }

  const persistPickupShow = async (show: Show | null) => {
    const updatedCart = await setPickupShow(show ? pickupShowFromShow(show) : null)
    if (updatedCart) {
      notifyCartUpdated({ cart: updatedCart })
    }
    return updatedCart
  }

  const handleSetShippingMethod = async (id: string) => {
    setError(null)

    let currentId: string | null = null
    setIsLoading(true)
    setShippingMethodId((prev) => {
      currentId = prev
      return id
    })

    try {
      const updatedCart = await setShippingMethod({
        cartId: cart.id,
        shippingMethodId: id,
      })
      if (updatedCart?.shipping_methods) {
        setConfirmedShippingMethods(updatedCart.shipping_methods)
      }

      const nextIsPickup = pickupOption?.id === id
      if (!nextIsPickup) {
        setPendingShowId(null)
        const clearedCart = await persistPickupShow(null)
        if (clearedCart) {
          notifyCartUpdated({ cart: clearedCart })
        } else if (updatedCart) {
          notifyCartUpdated({ cart: updatedCart })
        }
      } else if (updatedCart) {
        notifyCartUpdated({ cart: updatedCart })
      }
    } catch (err) {
      setShippingMethodId(currentId)
      setError(err instanceof Error ? err.message : "Could not save delivery")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSelectShow = async (showId: string) => {
    const show = upcomingShows.find((candidate) => candidate.id === showId)
    if (!show) {
      return
    }

    setError(null)
    setIsLoading(true)
    setPendingShowId(show.id)

    try {
      await persistPickupShow(show)
      setPendingShowId(null)
    } catch (err) {
      setPendingShowId(null)
      setError(err instanceof Error ? err.message : "Could not save the show")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      appliedDeliveryDefault.current = false
      return
    }

    if (
      appliedDeliveryDefault.current ||
      !defaultShippingMethodId ||
      isLoading
    ) {
      return
    }

    appliedDeliveryDefault.current = true

    const selectedCartMethodId =
      confirmedShippingMethods?.at(-1)?.shipping_option_id ??
      cartShippingOptionId

    if (
      selectedCartMethodId &&
      shippingMethods?.some((method) => method.id === selectedCartMethodId)
    ) {
      return
    }

    void handleSetShippingMethod(defaultShippingMethodId)
  }, [
    cartShippingOptionId,
    confirmedShippingMethods,
    defaultShippingMethodId,
    isLoading,
    isOpen,
    shippingMethods,
  ])

  const collapsedShow = pickupShowFromMetadata(cart.metadata)

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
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
          {!isOpen && (cart.shipping_methods?.length ?? 0) > 0 && (
            <CheckCircleSolid color="#e23b16" />
          )}
        </Heading>
        {!isOpen &&
          cart?.shipping_address &&
          cart?.billing_address &&
          cart?.email && (
            <Text>
              <button
                onClick={handleEdit}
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
                  onChange={(v) => {
                    if (v) {
                      return handleSetShippingMethod(v)
                    }
                  }}
                >
                  {shippingMethods?.map((option) => {
                    const isDisabled =
                      option.price_type === "calculated" &&
                      !isLoadingPrices &&
                      !(calculatedPricesMap[option.id] > 0)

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
                          ) : calculatedPricesMap[option.id] > 0 ? (
                            convertToLocale({
                              amount: calculatedPricesMap[option.id],
                              currency_code: cart?.currency_code,
                            })
                          ) : isLoadingPrices ? (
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
                          : "No upcoming shows"}
                      </span>
                    </Radio>
                  ) : null}
                </RadioGroup>
              </div>
            </div>
          </div>

          {pickupSelected && hasUpcomingShows && (
            <div className="grid">
              <div className="flex flex-col">
                <span className="font-medium txt-medium text-ui-fg-base">
                  Show
                </span>
                <span className="mb-4 text-ui-fg-muted txt-medium">
                  Choose a show and come to our merchandise stand. We will have your order packed and ready.
                </span>
              </div>
              <div data-testid="pickup-show-options-container">
                <div className="pb-8 md:pt-0 pt-2">
                  <RadioGroup
                    value={selectedShow?.id ?? ""}
                    onChange={(value) => {
                      if (value) {
                        return handleSelectShow(value)
                      }
                    }}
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
                                show.id === selectedShow?.id,
                            }
                          )}
                        >
                          <div className="flex items-center gap-x-4">
                            <MedusaRadio checked={show.id === selectedShow?.id} />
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
              error={error}
              data-testid="delivery-option-error-message"
            />
            <Button
              size="large"
              className="mt"
              onClick={handleSubmit}
              isLoading={isLoading}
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
            {cart && (cart.shipping_methods?.length ?? 0) > 0 && (
              <div className="flex flex-col w-1/3">
                <Text className="txt-medium-plus text-ui-fg-base mb-1">
                  Method
                </Text>
                <Text className="txt-medium text-ui-fg-subtle">
                  {cart.shipping_methods!.at(-1)!.name}{" "}
                  {convertToLocale({
                    amount:
                      cart.shipping_methods!.at(-1)!.total ??
                      cart.shipping_methods!.at(-1)!.amount!,
                    currency_code: cart?.currency_code,
                  })}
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

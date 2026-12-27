"use client"
import { RadioGroup } from "@headlessui/react"
import { getPaymentInfo, isStripeLike } from "@lib/constants"
import { goToStep, useCheckoutCart } from "../checkout-cart"
import { trackAddPaymentInfo } from "@lib/analytics/ecommerce"
import { CheckCircleSolid, CreditCard } from "@medusajs/icons"
import Bancontact from "@modules/common/icons/bancontact"
import Ideal from "@modules/common/icons/ideal"
import PayPal from "@modules/common/icons/paypal"
import {
  AmazonPay,
  ApplePay,
  Eps,
  GooglePay,
  Klarna,
  MbWay,
  Satispay,
  StripeLink,
  WeChat,
} from "@modules/common/icons/payment-brands"
import ErrorMessage from "@modules/checkout/components/error-message"
import PaymentContainer, {
  StripePaymentContainer,
} from "@modules/checkout/components/payment-container"
import Divider from "@modules/common/components/divider"
import { Button, Heading, Text, clx } from "@modules/common/components/ui"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

const Payment = () => {
  const {
    cart,
    paymentMethods,
    activeSession,
    startPayment,
    startingPayment,
    paymentError,
    deliveryPending,
    deliveryConfirmed,
    updatingCart,
  } = useCheckoutCart()

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [stripeMethodType, setStripeMethodType] = useState<string | null>(null)
  const [choice, setChoice] = useState("")

  const searchParams = useSearchParams()
  const router = useRouter()
  const step = searchParams.get("step")
  const isOpen = step === "payment"
  const onlyStripe =
    paymentMethods.length === 1 && isStripeLike(paymentMethods[0].id)
      ? paymentMethods[0].id
      : null

  const selectedPaymentMethod =
    onlyStripe ??
    (paymentMethods.some(({ id }) => id === choice)
      ? choice
      : activeSession?.provider_id ?? "")

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards &&
    ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])
      ?.length > 0 &&
    cart?.total === 0
  )

  const paymentReady = deliveryConfirmed && (activeSession || paidByGiftcard)
  const stripeSelected = isStripeLike(selectedPaymentMethod)
  const needsSession = activeSession?.provider_id !== selectedPaymentMethod
  const busy = startingPayment || updatingCart || isLoading

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      if (!paidByGiftcard && needsSession) {
        if (!(await startPayment(selectedPaymentMethod)) || stripeSelected)
          return
      }
      trackAddPaymentInfo(
        cart,
        stripeMethodType || selectedPaymentMethod || undefined
      )
      goToStep("review")
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setError(null)
  }, [isOpen])

  useEffect(() => {
    const stored = window.sessionStorage.getItem(stripeMethodKey(cart.id))
    if (stored) {
      setStripeMethodType(stored)
    }
  }, [cart.id])

  const rememberStripeMethod = (type: string) => {
    setStripeMethodType(type)
    window.sessionStorage.setItem(stripeMethodKey(cart.id), type)
  }

  useEffect(() => {
    if (
      (step === "delivery" || isOpen || step === "review") &&
      deliveryConfirmed &&
      !paidByGiftcard &&
      !busy &&
      !paymentError &&
      stripeSelected &&
      needsSession &&
      (onlyStripe || isOpen)
    ) {
      void startPayment(selectedPaymentMethod)
    }
  }, [
    step,
    isOpen,
    deliveryConfirmed,
    paidByGiftcard,
    busy,
    paymentError,
    stripeSelected,
    needsSession,
    onlyStripe,
    startPayment,
    selectedPaymentMethod,
  ])

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          id="checkout-payment"
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none":
                !isOpen && !paymentReady,
            }
          )}
        >
          Payment
          {!isOpen && paymentReady && <CheckCircleSolid color="#e23b16" />}
        </Heading>
        {!isOpen &&
          (paymentReady || (step === "review" && deliveryConfirmed)) && (
            <Text>
              <button
                onClick={() => goToStep("payment")}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                data-testid="edit-payment-button"
              >
                Edit
              </button>
            </Text>
          )}
      </div>
      <div>
        {isOpen &&
          !deliveryConfirmed &&
          (deliveryPending || updatingCart ? (
            <p role="status">Confirming delivery and order total...</p>
          ) : (
            <button type="button" onClick={() => goToStep("delivery")}>
              Confirm delivery to continue
            </button>
          ))}
        <div className={isOpen && deliveryConfirmed ? "block" : "hidden"}>
          {!paidByGiftcard && !paymentMethods.length && (
            <button type="button" onClick={() => router.refresh()}>
              No payment methods available. Try again
            </button>
          )}
          {!paidByGiftcard && onlyStripe && !paymentError && (
            <StripePaymentContainer
              bare
              paymentProviderId={onlyStripe}
              selectedPaymentOptionId={onlyStripe}
              setError={setError}
              setPaymentComplete={setPaymentComplete}
              setStripeMethodType={rememberStripeMethod}
            />
          )}

          {!paidByGiftcard && !onlyStripe && !!paymentMethods.length && (
            <RadioGroup
              disabled={busy}
              value={selectedPaymentMethod}
              onChange={(value: string) => {
                setError(null)
                setPaymentComplete(false)
                setChoice(value)
              }}
            >
              {paymentMethods.map((paymentMethod) => (
                <div key={paymentMethod.id}>
                  {isStripeLike(paymentMethod.id) ? (
                    <StripePaymentContainer
                      paymentProviderId={paymentMethod.id}
                      selectedPaymentOptionId={selectedPaymentMethod}
                      setError={setError}
                      setPaymentComplete={setPaymentComplete}
                      setStripeMethodType={rememberStripeMethod}
                    />
                  ) : (
                    <PaymentContainer
                      paymentProviderId={paymentMethod.id}
                      selectedPaymentOptionId={selectedPaymentMethod}
                    />
                  )}
                </div>
              ))}
            </RadioGroup>
          )}

          {paidByGiftcard && (
            <div className="flex flex-col w-1/3">
              <Text className="txt-medium-plus text-ui-fg-base mb-1 font-bold">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          )}

          {startingPayment && <p role="status">Loading payment methods...</p>}
          <ErrorMessage
            error={paymentError ?? error}
            data-testid="payment-method-error-message"
          />
          {paymentError && (
            <button
              type="button"
              disabled={busy}
              onClick={() => startPayment(selectedPaymentMethod)}
            >
              Try again
            </button>
          )}

          <Button
            size="large"
            className="mt-6"
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              busy ||
              !deliveryConfirmed ||
              (!paidByGiftcard &&
                (!selectedPaymentMethod ||
                  (stripeSelected && (needsSession || !paymentComplete))))
            }
            data-testid="submit-payment-button"
          >
            {!activeSession && isStripeLike(selectedPaymentMethod)
              ? "Enter payment details"
              : "Continue to review"}
          </Button>
        </div>

        <div className={isOpen ? "hidden" : "block"}>
          {cart && paymentReady && activeSession ? (
            <div className="flex flex-col">
              <Text className="txt-medium-plus text-ui-fg-base mb-1 font-bold">
                Payment method
              </Text>
              <div
                className="flex items-center gap-x-2 txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                {stripeMethodIcon(stripeMethodType)}
                <Text>
                  {stripeMethodLabel(stripeMethodType) ||
                    getPaymentInfo(activeSession?.provider_id)?.title ||
                    activeSession?.provider_id}
                </Text>
              </div>
            </div>
          ) : paidByGiftcard ? (
            <div className="flex flex-col">
              <Text className="txt-medium-plus text-ui-fg-base mb-1 font-bold">
                Payment method
              </Text>
              <Text
                className="txt-medium text-ui-fg-subtle"
                data-testid="payment-method-summary"
              >
                Gift card
              </Text>
            </div>
          ) : null}
        </div>
      </div>
      <Divider />
    </div>
  )
}

const STRIPE_METHOD_LABELS: Record<string, string> = {
  card: "Card",
  ideal: "iDEAL",
  bancontact: "Bancontact",
  paypal: "PayPal",
  klarna: "Klarna",
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  amazon_pay: "Amazon Pay",
  link: "Link",
  eps: "EPS",
  wechat_pay: "WeChat Pay",
  mb_way: "MB WAY",
  satispay: "Satispay",
}

const stripeMethodKey = (cartId: string) => `stripe-method:${cartId}`

const stripeMethodIcon = (type: string | null) => {
  switch (type) {
    case "card":
      return <CreditCard />
    case "ideal":
      return <Ideal />
    case "bancontact":
      return <Bancontact />
    case "paypal":
      return <PayPal />
    case "klarna":
      return <Klarna />
    case "wechat_pay":
      return <WeChat />
    case "amazon_pay":
      return <AmazonPay />
    case "mb_way":
      return <MbWay />
    case "eps":
      return <Eps />
    case "link":
      return <StripeLink />
    case "apple_pay":
      return <ApplePay />
    case "google_pay":
      return <GooglePay />
    case "satispay":
      return <Satispay />
    default:
      return null
  }
}

const stripeMethodLabel = (type: string | null) => {
  if (!type) {
    return null
  }

  return (
    STRIPE_METHOD_LABELS[type] ||
    type
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  )
}

export default Payment

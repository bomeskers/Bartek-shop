"use client"
import { RadioGroup } from "@headlessui/react"
import { getPaymentInfo, isManual, isStripeLike } from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import { trackAddPaymentInfo } from "@lib/analytics/ecommerce"
import { notifyCartUpdated } from "@lib/util/cart-events"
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
import {
  Button,
  Heading,
  Text,
  clx,
} from "@modules/common/components/ui"
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

const Payment = ({
  cart,
  availablePaymentMethods,
}: {
  cart: HttpTypes.StoreCart
  availablePaymentMethods: { id: string }[]
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) => paymentSession.status === "pending"
  )

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [stripeMethodType, setStripeMethodType] = useState<string | null>(null)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ""
  )

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "payment"
  const initiatingStripe = useRef(false)
  const paymentMethods = (availablePaymentMethods ?? []).filter(
    (method) => !isManual(method.id)
  )
  const onlyStripe =
    paymentMethods.length === 1 && isStripeLike(paymentMethods[0].id)
      ? paymentMethods[0].id
      : null

  const startPaymentSession = useCallback(
    async (method: string) => {
      const updatedCart = await initiatePaymentSession(cart, {
        provider_id: method,
      })
      if (updatedCart) {
        notifyCartUpdated({ cart: updatedCart })
      }
      return updatedCart
    },
    [cart]
  )

  const setPaymentMethod = async (method: string) => {
    setError(null)
    setSelectedPaymentMethod(method)
    if (isStripeLike(method)) {
      await startPaymentSession(method)
    }
  }

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards && ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])?.length > 0 && cart?.total === 0
  )

  const paymentReady =
    (activeSession && (cart?.shipping_methods?.length ?? 0) !== 0) || paidByGiftcard

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)

      return params.toString()
    },
    [searchParams]
  )

  const handleEdit = () => {
    router.push(pathname + "?" + createQueryString("step", "payment"), {
      scroll: false,
    })
  }

  const handleSubmit = async () => {
    setIsLoading(true)
    try {
      const shouldInputPaymentDetails =
        isStripeLike(selectedPaymentMethod) && !activeSession

      const checkActiveSession =
        activeSession?.provider_id === selectedPaymentMethod

      if (!checkActiveSession) {
        await startPaymentSession(selectedPaymentMethod)
      }

      if (!shouldInputPaymentDetails) {
        trackAddPaymentInfo(
          cart,
          stripeMethodType || selectedPaymentMethod || undefined
        )
        return router.push(
          pathname + "?" + createQueryString("step", "review"),
          {
            scroll: false,
          }
        )
      }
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
    if (!isOpen || !onlyStripe) {
      return
    }

    setSelectedPaymentMethod(onlyStripe)

    if (activeSession?.provider_id === onlyStripe || initiatingStripe.current) {
      return
    }

    initiatingStripe.current = true
    startPaymentSession(onlyStripe)
      .catch((err) => {
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        initiatingStripe.current = false
      })
  }, [isOpen, onlyStripe, activeSession?.provider_id, cart.id, startPaymentSession])

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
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
        {!isOpen && paymentReady && (
          <Text>
            <button
              onClick={handleEdit}
              className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="edit-payment-button"
            >
              Edit
            </button>
          </Text>
        )}
      </div>
      <div>
        <div className={isOpen ? "block" : "hidden"}>
          {!paidByGiftcard && onlyStripe && (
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
              value={selectedPaymentMethod}
              onChange={(value: string) => setPaymentMethod(value)}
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

          <ErrorMessage
            error={error}
            data-testid="payment-method-error-message"
          />

          <Button
            size="large"
            className="mt-6"
            onClick={handleSubmit}
            isLoading={isLoading}
            disabled={
              (isStripeLike(selectedPaymentMethod) && !paymentComplete) ||
              (!selectedPaymentMethod && !paidByGiftcard)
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

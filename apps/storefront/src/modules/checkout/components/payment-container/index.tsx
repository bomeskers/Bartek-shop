import { Radio as RadioGroupOption } from "@headlessui/react"
import { Text, clx } from "@modules/common/components/ui"
import React, { useContext } from "react"

import Radio from "@modules/common/components/radio"

import { getPaymentInfo, isManual } from "@lib/constants"
import { getPaymentErrorMessage } from "@lib/util/payment-error"
import SkeletonCardDetails from "@modules/skeletons/components/skeleton-card-details"
import { PaymentElement } from "@stripe/react-stripe-js"
import PaymentTest from "../payment-test"
import { StripeContext } from "../payment-wrapper/stripe-wrapper"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  disabled?: boolean
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  children,
}) => {
  const isDevelopment = process.env.NODE_ENV === "development"
  const paymentInfo = getPaymentInfo(paymentProviderId)

  return (
    <RadioGroupOption
      key={paymentProviderId}
      value={paymentProviderId}
      disabled={disabled}
      className={clx(
        "flex flex-col gap-y-2 text-small-regular cursor-pointer py-4 border rounded-rounded px-8 mb-2 hover:shadow-borders-interactive-with-active",
        {
          "border-ui-border-interactive":
            selectedPaymentOptionId === paymentProviderId,
        }
      )}
    >
      <div className="flex items-center justify-between ">
        <div className="flex items-center gap-x-4">
          <Radio checked={selectedPaymentOptionId === paymentProviderId} />
          <Text className="text-base-regular">
            {paymentInfo?.title || paymentProviderId}
          </Text>
          {isManual(paymentProviderId) && isDevelopment && (
            <PaymentTest className="hidden small:block" />
          )}
        </div>
        <span className="justify-self-end text-ui-fg-base">
          {paymentInfo?.icon}
        </span>
      </div>
      {isManual(paymentProviderId) && isDevelopment && (
        <PaymentTest className="small:hidden text-[10px]" />
      )}
      {children}
    </RadioGroupOption>
  )
}

export default PaymentContainer

export const StripePaymentContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  disabled = false,
  bare = false,
  setError,
  setPaymentComplete,
  setStripeMethodType,
}: Omit<PaymentContainerProps, "children"> & {
  bare?: boolean
  setError: (error: string | null) => void
  setPaymentComplete: (complete: boolean) => void
  setStripeMethodType?: (type: string) => void
}) => {
  const stripeReady = useContext(StripeContext)

  const element = stripeReady ? (
    <div className={bare ? undefined : "my-4 transition-all duration-150 ease-in-out"}>
      {!bare && (
        <Text className="txt-medium-plus text-ui-fg-base mb-1">
          Enter your payment details:
        </Text>
      )}
      <PaymentElement
        options={{ layout: "accordion" }}
        onChange={(e) => {
          setError(null)
          setPaymentComplete(e.complete)
          if (e.value.type) {
            setStripeMethodType?.(e.value.type)
          }
        }}
        // Without a handler Stripe.js reports a failed mount as an
        // unhandled "payment Element loaderror" and the option renders
        // blank with no explanation. Surface it in the checkout's own
        // error slot instead.
        onLoadError={(e) => {
          setPaymentComplete(false)
          setError(
            getPaymentErrorMessage(e.error) ??
              "Could not load the payment methods."
          )
        }}
      />
    </div>
  ) : (
    <SkeletonCardDetails />
  )

  if (bare) {
    return element
  }

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      disabled={disabled}
    >
      {selectedPaymentOptionId === paymentProviderId && element}
    </PaymentContainer>
  )
}

"use client"

import { Stripe, StripeElementsOptions } from "@stripe/stripe-js"
import { Elements } from "@stripe/react-stripe-js"
import { HttpTypes } from "@medusajs/types"
import { createContext, useMemo } from "react"

type StripeWrapperProps = {
  paymentSession: HttpTypes.StorePaymentSession
  stripeKey?: string
  stripePromise: Promise<Stripe | null> | null
  children: React.ReactNode
}

export const StripeContext = createContext(false)

const StripeWrapper: React.FC<StripeWrapperProps> = ({
  paymentSession,
  stripeKey,
  stripePromise,
  children,
}) => {
  const clientSecret = paymentSession!.data?.client_secret as string | undefined
  const options: StripeElementsOptions = useMemo(() => ({
    clientSecret,
    locale: "en",
    fonts: [
      {
        cssSrc:
          typeof window === "undefined"
            ? "http://localhost:8000/fonts/obviously.css"
            : `${window.location.origin}/fonts/obviously.css`,
      },
    ],
    appearance: {
      theme: "flat",
      variables: {
        colorPrimary: "#e23b16",
        colorBackground: "#f6f1ea",
        colorText: "#e23b16",
        colorTextSecondary: "#e23b16",
        colorTextPlaceholder: "rgba(226, 59, 22, 0.45)",
        colorDanger: "#e23b16",
        fontFamily:
          'Obviously, "Helvetica Neue", Helvetica, Arial, sans-serif',
        fontSizeBase: "16px",
        borderRadius: "0px",
        spacingUnit: "4px",
      },
      rules: {
        ".AccordionItem": {
          backgroundColor: "transparent",
          border: "1px solid rgba(226, 59, 22, 0.28)",
          boxShadow: "none",
          color: "#e23b16",
        },
        ".AccordionItem--selected, .AccordionItem:hover": {
          borderColor: "#e23b16",
          boxShadow: "none",
          color: "#e23b16",
        },
        ".Input, .Block": {
          backgroundColor: "transparent",
          border: "1px solid rgba(226, 59, 22, 0.4)",
          boxShadow: "none",
          color: "#e23b16",
        },
        ".Input:focus": {
          borderColor: "#e23b16",
          boxShadow: "none",
        },
        ".Label": {
          color: "#e23b16",
          fontWeight: "700",
        },
      },
    },
  }), [clientSecret])

  if (!stripeKey) {
    throw new Error(
      "Stripe key is missing. Set the NEXT_PUBLIC_STRIPE_KEY (Stripe) or NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY (Medusa Payments) environment variable."
    )
  }

  if (!stripePromise) {
    throw new Error(
      "Stripe promise is missing. Make sure you have provided a valid Stripe key."
    )
  }

  if (!paymentSession?.data?.client_secret) {
    throw new Error(
      "Stripe client secret is missing. Cannot initialize Stripe."
    )
  }

  return (
    <StripeContext.Provider value={true}>
      <Elements options={options} stripe={stripePromise}>
        {children}
      </Elements>
    </StripeContext.Provider>
  )
}

export default StripeWrapper

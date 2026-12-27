"use client"

import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import { useCheckoutCart } from "@modules/checkout/components/checkout-cart"
import Payment from "@modules/checkout/components/payment"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef } from "react"

export default function CheckoutForm({
  customer,
  countries,
}: {
  customer: HttpTypes.StoreCustomer | null
  countries: { iso_2?: string | null; display_name?: string | null }[]
}) {
  const { cart } = useCheckoutCart()
  const step = useSearchParams().get("step")
  const previousStep = useRef(step)

  useEffect(() => {
    const from = previousStep.current
    previousStep.current = step
    const continuing =
      (from === "address" && step === "delivery") ||
      (from === "delivery" && step === "payment")
    if (!continuing || !window.matchMedia("(max-width: 899px)").matches) return

    // Wait for the previous section to collapse before aligning the new one.
    const frame = requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")
      document.getElementById(`checkout-${step}`)?.scrollIntoView({
        block: "start",
        behavior: reduceMotion.matches ? "instant" : "smooth",
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [step])

  return (
    <div className="w-full grid grid-cols-1">
      <Addresses cart={cart} customer={customer} countries={countries} />

      <Shipping />

      <PaymentWrapper>
        <Payment />
        <Review cart={cart} />
      </PaymentWrapper>
    </div>
  )
}

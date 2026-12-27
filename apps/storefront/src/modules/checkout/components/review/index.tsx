"use client"

import { Heading, Text, clx } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import PaymentButton from "../payment-button"
import { useCheckoutCart } from "../checkout-cart"
import { useSearchParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import {
  isNewsletterOptIn,
  NEWSLETTER_OPT_IN_LABEL,
} from "@lib/util/newsletter"

const Review = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  const searchParams = useSearchParams()

  const isOpen = searchParams.get("step") === "review"

  const paidByGiftcard = !!(
    (cart as unknown as Record<string, unknown>)?.gift_cards &&
    ((cart as unknown as Record<string, unknown>)?.gift_cards as unknown[])
      ?.length > 0 &&
    cart?.total === 0
  )

  const { deliveryConfirmed, activeSession, updatingCart, startingPayment } =
    useCheckoutCart()
  const previousStepsCompleted =
    deliveryConfirmed &&
    !updatingCart &&
    !startingPayment &&
    (activeSession || paidByGiftcard)

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className={clx(
            "flex flex-row text-3xl-regular gap-x-2 items-baseline",
            {
              "opacity-50 pointer-events-none select-none": !isOpen,
            }
          )}
        >
          Review
        </Heading>
      </div>
      {isOpen && previousStepsCompleted && (
        <>
          {isNewsletterOptIn(cart.metadata) && (
            <div className="flex items-start gap-x-1 w-full mb-4">
              <Text className="txt-medium text-ui-fg-subtle">
                {NEWSLETTER_OPT_IN_LABEL}
              </Text>
            </div>
          )}
          <div className="flex items-start gap-x-1 w-full mb-6">
            <div className="w-full">
              <Text className="txt-medium-plus text-ui-fg-base mb-1">
                By clicking Place order, you agree to BARTEK&apos;s{" "}
                <LocalizedClientLink href="/terms" className="underline">
                  terms
                </LocalizedClientLink>{" "}
                and{" "}
                <LocalizedClientLink href="/returns" className="underline">
                  return policy
                </LocalizedClientLink>
                , and you have read the{" "}
                <LocalizedClientLink href="/privacy" className="underline">
                  privacy policy
                </LocalizedClientLink>
                .
              </Text>
            </div>
          </div>
          <PaymentButton cart={cart} data-testid="submit-order-button" />
        </>
      )}
    </div>
  )
}

export default Review

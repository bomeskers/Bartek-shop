"use client"

import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import { useCheckoutCart } from "@modules/checkout/components/checkout-cart"
import Payment from "@modules/checkout/components/payment"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default function CheckoutForm({
  customer,
  countries,
}: {
  customer: HttpTypes.StoreCustomer | null
  countries: { iso_2?: string | null; display_name?: string | null }[]
}) {
  const { cart, shippingMethods, paymentMethods, upcomingShows } =
    useCheckoutCart()

  return (
    <div className="w-full grid grid-cols-1">
      <Addresses cart={cart} customer={customer} countries={countries} />

      <Shipping
        cart={cart}
        availableShippingMethods={shippingMethods}
        upcomingShows={upcomingShows}
      />

      <PaymentWrapper>
        <Payment cart={cart} availablePaymentMethods={paymentMethods} />
        <Review cart={cart} />
      </PaymentWrapper>
    </div>
  )
}

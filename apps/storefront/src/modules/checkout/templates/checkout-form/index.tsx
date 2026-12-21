"use client"

import { HttpTypes } from "@medusajs/types"
import Addresses from "@modules/checkout/components/addresses"
import { useCheckoutCart } from "@modules/checkout/components/checkout-cart"
import Payment from "@modules/checkout/components/payment"
import Review from "@modules/checkout/components/review"
import Shipping from "@modules/checkout/components/shipping"

export default function CheckoutForm({
  customer,
}: {
  customer: HttpTypes.StoreCustomer | null
}) {
  const { cart, shippingMethods, paymentMethods } = useCheckoutCart()

  return (
    <div className="w-full grid grid-cols-1">
      <div className="pb-10">
        <h1>Checkout</h1>
      </div>
      <Addresses cart={cart} customer={customer} />

      <Shipping cart={cart} availableShippingMethods={shippingMethods} />

      <Payment cart={cart} availablePaymentMethods={paymentMethods} />

      <Review cart={cart} />
    </div>
  )
}

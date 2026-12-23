"use client"

import { HttpTypes } from "@medusajs/types"
import { CheckoutCartProvider } from "@modules/checkout/components/checkout-cart"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutTracker from "@modules/analytics/components/checkout-tracker"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"

const CheckoutClient = ({
  cart,
  customer,
  shippingMethods,
  paymentMethods,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  shippingMethods: HttpTypes.StoreCartShippingOption[]
  paymentMethods: { id: string }[]
}) => {
  return (
    <CheckoutCartProvider
      cart={cart}
      shippingMethods={shippingMethods}
      paymentMethods={paymentMethods}
    >
      <CheckoutTracker cart={cart} />
      <div className="checkout-page copy-page" data-testid="checkout-container">
        <div className="pb-10">
          <h1>Checkout</h1>
        </div>
        <div className="commerce-cart">
          <PaymentWrapper>
            <CheckoutForm customer={customer} />
          </PaymentWrapper>
          <div className="relative">
            <div className="sticky top-[calc(13vh+1.5rem)]">
              <CheckoutSummary />
            </div>
          </div>
        </div>
      </div>
    </CheckoutCartProvider>
  )
}

export default CheckoutClient

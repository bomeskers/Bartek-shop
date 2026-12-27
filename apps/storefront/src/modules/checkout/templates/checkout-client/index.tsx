"use client"

import type { Show } from "@lib/data/shows"
import { HttpTypes } from "@medusajs/types"
import { CheckoutCartProvider } from "@modules/checkout/components/checkout-cart"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutTracker from "@modules/analytics/components/checkout-tracker"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"

const CheckoutClient = ({
  cart,
  customer,
  countries,
  shippingMethods,
  paymentMethods,
  upcomingShows,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  countries: { iso_2?: string | null; display_name?: string | null }[]
  shippingMethods: HttpTypes.StoreCartShippingOption[] | null
  paymentMethods: { id: string }[] | null
  upcomingShows: Promise<Show[]>
}) => {
  return (
    <CheckoutCartProvider
      key={`${cart.id}:${cart.region_id}`}
      cart={cart}
      shippingMethods={shippingMethods}
      paymentMethods={paymentMethods}
      upcomingShows={upcomingShows}
    >
      <CheckoutTracker cart={cart} />
      <div className="checkout-page copy-page" data-testid="checkout-container">
        <div className="pb-10">
          <h1>Checkout</h1>
        </div>
        <div className="commerce-cart">
          <CheckoutForm customer={customer} countries={countries} />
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

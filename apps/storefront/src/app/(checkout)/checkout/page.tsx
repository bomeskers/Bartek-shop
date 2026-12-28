import { retrieveCart } from "@lib/data/cart"
import { CHECKOUT_CART_FIELDS } from "@lib/util/server-cart"
import { retrieveCustomer } from "@lib/data/customer"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import { listStoreCountries } from "@lib/data/regions"
import { listShows } from "@lib/data/shows"
import CheckoutClient from "@modules/checkout/templates/checkout-client"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Checkout",
}

export default async function Checkout() {
  const cartPromise = retrieveCart(undefined, CHECKOUT_CART_FIELDS)
  const [cart, customer, countries, shippingMethods, paymentMethods] =
    await Promise.all([
      cartPromise,
      retrieveCustomer(),
      listStoreCountries(),
      cartPromise.then((cart) =>
        cart?.shipping_address?.country_code
          ? listCartShippingMethods(cart.id)
          : []
      ),
      cartPromise.then((cart) =>
        cart
          ? listCartPaymentMethods(cart.region_id ?? cart.region?.id ?? "")
          : []
      ),
    ])

  if (!cart) {
    return notFound()
  }

  // Stream the optional concert feed without delaying regular delivery.
  const upcomingShows = listShows().then(({ upcoming }) => upcoming)

  return (
    <CheckoutClient
      cart={cart}
      customer={customer}
      countries={countries}
      shippingMethods={shippingMethods}
      paymentMethods={paymentMethods}
      upcomingShows={upcomingShows}
    />
  )
}

import { ensureCheckoutPaymentSession, retrieveCart } from "@lib/data/cart"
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
  const cart = await retrieveCart()

  if (!cart) {
    return notFound()
  }

  const customer = await retrieveCustomer()
  const [shippingMethods, paymentMethods, countries, shows] = await Promise.all([
    listCartShippingMethods(cart.id),
    listCartPaymentMethods(cart.region?.id ?? ""),
    listStoreCountries(),
    listShows(),
  ])

  if (!shippingMethods || !paymentMethods) {
    return notFound()
  }

  const checkoutCart = await ensureCheckoutPaymentSession(cart)

  return (
    <CheckoutClient
      cart={checkoutCart}
      customer={customer}
      countries={countries}
      shippingMethods={shippingMethods}
      paymentMethods={paymentMethods}
      upcomingShows={shows.upcoming}
    />
  )
}

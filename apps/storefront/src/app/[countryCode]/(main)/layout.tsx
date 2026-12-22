import { Metadata, Viewport } from "next"

import { retrieveHeaderCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getBaseURL } from "@lib/util/env"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import CommerceShell from "@modules/layout/components/commerce-shell"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#f6f1ea",
  colorScheme: "only light",
}

export default async function PageLayout(props: { children: React.ReactNode }) {
  const customer = await retrieveCustomer()
  const cart = await retrieveHeaderCart()

  return (
    <CommerceShell>
      {customer && cart && (
        <CartMismatchBanner customer={customer} cart={cart} />
      )}
      {props.children}
    </CommerceShell>
  )
}

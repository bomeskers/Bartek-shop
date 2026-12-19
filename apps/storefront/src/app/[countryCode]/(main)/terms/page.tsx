import { Metadata } from "next"

import BandPage, { TextLink } from "@modules/band/band-page"

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for orders from the BARTEK shop.",
}

export default function TermsPage() {
  return (
    <BandPage title="Terms">
      <p>
        Orders are placed with BARTEK through this shop. Prices are in euro and
        include the tax shown at checkout. Payment is handled by Stripe (cards,
        iDEAL and Bancontact).
      </p>
      <p>
        Shipping prices for the Netherlands, Europe and the rest of the world
        are shown before you pay. They can be changed in the shop admin.
      </p>
      <p>
        If you are a consumer in the EU you can cancel a purchase within 14
        days of receiving it, as long as the item is unused and in its original
        packaging. Vinyl that has been played or a shirt that has been worn is
        excluded. Mail{" "}
        <TextLink href="mailto:bartekholland@gmail.com">bartekholland@gmail.com</TextLink>{" "}
        with your order number.
      </p>
      <p>
        How we handle personal data is described in the{" "}
        <TextLink href="/privacy">privacy policy</TextLink>.
      </p>
      <p>The original terms page on bartekholland.com had no published text.</p>
    </BandPage>
  )
}

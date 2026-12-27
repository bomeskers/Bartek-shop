import { Metadata } from "next"

import BandPage, { TextLink } from "@modules/band/band-page"

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How BARTEK collects and uses personal data on this website.",
}

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="flex flex-col gap-4">
    <h2>{title}</h2>
    {children}
  </section>
)

export default function PrivacyPage() {
  return (
    <BandPage title="Privacy policy">
      <p>Last updated: 23 December 2026</p>
      <p>
        This policy explains what personal data BARTEK collects through this
        website, why we use it, who we share it with, and what rights you have.
        It covers browsing the site, the merch shop, customer accounts and
        contact by email or phone.
      </p>

      <Section title="Who we are">
        <p>
          BARTEK is a band from Amsterdam, the Netherlands. We are responsible
          for the personal data described here. For privacy questions, requests
          or complaints, mail{" "}
          <TextLink href="mailto:bartekholland@gmail.com">
            bartekholland@gmail.com
          </TextLink>
          .
        </p>
      </Section>

      <Section title="What we collect">
        <p>We collect data you give us, and some data that is created when you use the site.</p>
        <ul className="list-disc pl-6 flex flex-col gap-2">
          <li>
            Orders: name, email address, phone number, shipping and billing
            address, company name if you enter one, the items you buy, order
            notes and payment status.
          </li>
          <li>
            Accounts: first name, last name, email address, phone number if you
            add one, password, saved addresses and order history.
          </li>
          <li>
            Contact: the name, email address, phone number and message you send
            us for bookings, orders or other questions.
          </li>
          <li>
            Shop use: cart contents, country or language preference, and
            technical data needed to keep the site working, such as IP address,
            browser type and pages requested.
          </li>
          <li>
            Site statistics: through Google Tag Manager and Google Analytics,
            information about how the site is used, such as pages visited,
            music and video plays, merch browsing, ticket clicks, device type
            and approximate location based on IP address.
          </li>
          <li>
            Newsletter: if you tick the fan checkbox at checkout, your email
            address and name.
          </li>
        </ul>
        <p>
          We do not store full card numbers. Payment details are entered with
          our payment provider.
        </p>
      </Section>

      <Section title="Why we use it">
        <ul className="list-disc pl-6 flex flex-col gap-2">
          <li>
            To take payment, pack and ship orders, send order updates and
            handle returns. This is needed to perform the purchase contract.
          </li>
          <li>
            To create and manage your account, keep you signed in and show your
            orders. This is needed to provide the account you asked for.
          </li>
          <li>
            To answer bookings, press and other messages. This is needed to
            respond to your request, or is in our legitimate interest to run
            the band.
          </li>
          <li>
            To keep the shop secure, prevent fraud and fix technical problems.
            This is in our legitimate interest.
          </li>
          <li>
            To keep order and payment records for tax and accounting. This is a
            legal obligation.
          </li>
          <li>
            To understand how the website is used, through Google Tag Manager
            and Google Analytics.
          </li>
          <li>
            To send occasional BARTEK updates if you opt in at checkout. This
            is based on your consent. You can unsubscribe at any time with the
            link in those emails.
          </li>
        </ul>
      </Section>

      <Section title="Cookies">
        <p>
          Cookies are small files stored in your browser. We use cookies that
          are needed to run the shop, and Google Tag Manager and Google
          Analytics may set cookies for site statistics.
        </p>
        <ul className="list-disc pl-6 flex flex-col gap-2">
          <li>
            <span>_medusa_cart_id</span>: keeps your cart. Lasts 7 days.
          </li>
          <li>
            <span>_medusa_jwt</span>: keeps you signed in. Lasts 7 days.
          </li>
          <li>
            <span>_medusa_cache_id</span>: helps the site load the right shop
            data. Lasts 1 day.
          </li>
          <li>
            <span>_medusa_locale</span>: remembers your language choice. Lasts
            1 year.
          </li>
          <li>
            <span>_medusa_pending_customer</span>: keeps signup details while
            you verify your email. Lasts 1 day.
          </li>
        </ul>
        <p>
          Stripe may also set cookies when you pay, to process the payment
          safely. You can delete or block cookies in your browser. If you block
          the shop cookies, the cart, checkout and account login may stop
          working.
        </p>
      </Section>

      <Section title="Who we share it with">
        <p>
          We share personal data only when needed to run the site, complete an
          order, or when the law requires it. We do not sell personal data.
        </p>
        <ul className="list-disc pl-6 flex flex-col gap-2">
          <li>
            Stripe, for card payments, iDEAL and Bancontact. Stripe processes
            payment data under its own privacy policy.
          </li>
          <li>
            Sendcloud and the carrier that delivers your order, such as
            PostNL. They receive the name, address and contact details needed
            to ship and track the parcel.
          </li>
          <li>
            Google, through Google Tag Manager and Google Analytics, and
            YouTube when you play a video on the site. Video players use
            YouTube’s privacy-enhanced mode, but YouTube still receives
            technical data when a video loads.
          </li>
          <li>
            Mailchimp, if you opt in to BARTEK updates at checkout. Mailchimp
            receives your email address and name so we can send those updates.
          </li>
          <li>
            Hosting, email and IT providers that store or process data for us.
          </li>
        </ul>
        <p>
          Show dates on the site are loaded from Bandsintown on our server.
          Your browser does not contact Bandsintown for that list. If you
          follow a link to Instagram, Facebook, Bandcamp, Spotify or another
          site, that service’s own privacy policy applies.
        </p>
      </Section>

      <Section title="International transfers">
        <p>
          Some providers, including Stripe, Google, YouTube and Mailchimp, may
          process data outside the European Economic Area. When that happens,
          the transfer is based on an adequacy decision or on standard
          contractual clauses, or another safeguard allowed by privacy law.
        </p>
      </Section>

      <Section title="How long we keep it">
        <ul className="list-disc pl-6 flex flex-col gap-2">
          <li>
            Order, invoice and payment records: 7 years, because Dutch tax law
            requires us to keep our administration that long.
          </li>
          <li>
            Account data: for as long as the account exists. After you ask us
            to delete the account, we remove account data unless we still need
            the related order records.
          </li>
          <li>
            Contact messages: for as long as needed to handle your request, and
            afterwards only if we still need them for bookings, disputes or
            legal claims.
          </li>
          <li>
            Newsletter data: until you unsubscribe or ask us to delete it.
          </li>
          <li>
            Cart and login cookies: until they expire or you delete them.
          </li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          Under the GDPR you can ask to access, correct or delete your personal
          data. You can also ask us to restrict or object to certain use, and
          you can ask for a copy of data you gave us.
        </p>
        <p>
          Mail{" "}
          <TextLink href="mailto:bartekholland@gmail.com">
            bartekholland@gmail.com
          </TextLink>{" "}
          with your request. We may ask you to confirm it is you. We reply
          within one month.
        </p>
        <p>
          You can also complain to the Dutch data protection authority, the
          Autoriteit Persoonsgegevens, via{" "}
          <TextLink href="https://www.autoriteitpersoonsgegevens.nl">
            autoriteitpersoonsgegevens.nl
          </TextLink>
          .
        </p>
      </Section>

      <Section title="Children">
        <p>
          This website is meant for a general audience, including people buying
          band merchandise. We do not knowingly collect personal data from
          children under 16 without permission from a parent or guardian. If
          you think a child has given us personal data, mail us and we will
          delete it.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          We may update this policy when the website, the shop or the law
          changes. The date at the top shows when it was last updated. The
          current version is always on this page.
        </p>
      </Section>
    </BandPage>
  )
}

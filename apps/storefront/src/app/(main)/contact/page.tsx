import { Metadata } from "next"

import { SOCIALS } from "@lib/content/bartek"
import TrackedLink from "@modules/analytics/components/tracked-link"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const SOCIAL_LINKS = SOCIALS.filter(
  (item) => item.label === "Instagram" || item.label === "Facebook"
)

export const metadata: Metadata = {
  title: "Contact",
  description: "Bookings, press and other contact for BARTEK.",
}

export default function ContactPage() {
  return (
    <div className="contact-page">
        <h1>Contact</h1>
        <section className="contact-row" style={{ "--i": 0 }}>
          <h2>Bookings</h2>
          <div className="contact-meta">
            <TrackedLink
              href="mailto:bartekholland@gmail.com"
              eventName="contact_click"
              eventParams={{ link_type: "email" }}
            >
              bartekholland@gmail.com
            </TrackedLink>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 1 }}>
          <h2>Press / label</h2>
          <div className="contact-meta">
            <span>Suburban Records</span>
            <span>Ronald Draijer</span>
            <TrackedLink
              href="mailto:infodesk@suburban.nl"
              eventName="contact_click"
              eventParams={{ link_type: "email_suburban" }}
            >
              infodesk@suburban.nl
            </TrackedLink>
            <TrackedLink
              href="tel:+31235445250"
              eventName="contact_click"
              eventParams={{ link_type: "phone" }}
            >
              +31 (0)23-54 45 250
            </TrackedLink>
            <TrackedLink
              href="https://www.suburban.nl"
              target="_blank"
              rel="noreferrer"
              eventName="outbound_click"
              eventParams={{ link_type: "suburban" }}
            >
              suburban.nl
            </TrackedLink>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 2 }}>
          <h2>Other</h2>
          <div className="contact-meta">
            <TrackedLink
              href="mailto:bartekholland@gmail.com"
              eventName="contact_click"
              eventParams={{ link_type: "email" }}
            >
              bartekholland@gmail.com
            </TrackedLink>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 3 }}>
          <h2>Social</h2>
          <div className="contact-meta">
            {SOCIAL_LINKS.map((item) => (
              <TrackedLink
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                eventName="outbound_click"
                eventParams={{ link_type: item.label.toLowerCase() }}
              >
                {item.label}
              </TrackedLink>
            ))}
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 4 }}>
          <h2>Legal</h2>
          <div className="contact-meta">
            <LocalizedClientLink href="/privacy">Privacy policy</LocalizedClientLink>
            <LocalizedClientLink href="/terms">Terms</LocalizedClientLink>
          </div>
        </section>
    </div>
  )
}

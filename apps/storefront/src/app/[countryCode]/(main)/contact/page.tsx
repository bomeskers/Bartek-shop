import { Metadata } from "next"

import { SOCIALS } from "@lib/content/bartek"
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
            <a href="mailto:bartekholland@gmail.com">bartekholland@gmail.com</a>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 1 }}>
          <h2>Press / label</h2>
          <div className="contact-meta">
            <span>Suburban Records</span>
            <span>Ronald Draijer</span>
            <a href="mailto:infodesk@suburban.nl">infodesk@suburban.nl</a>
            <a href="tel:+31235445250">+31 (0)23-54 45 250</a>
            <a href="https://www.suburban.nl" target="_blank" rel="noreferrer">
              suburban.nl
            </a>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 2 }}>
          <h2>Other</h2>
          <div className="contact-meta">
            <a href="mailto:bartekholland@gmail.com">bartekholland@gmail.com</a>
          </div>
        </section>
        <section className="contact-row" style={{ "--i": 3 }}>
          <h2>Social</h2>
          <div className="contact-meta">
            {SOCIAL_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noreferrer"
              >
                {item.label}
              </a>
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

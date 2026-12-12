import { Metadata } from "next"

import CommerceShell from "@modules/layout/components/commerce-shell"

export const metadata: Metadata = {
  title: "Contact",
  description: "Bookings, press and other contact for BARTEK.",
}

export default function ContactPage() {
  return (
    <CommerceShell>
      <div className="contact-page">
        <h1>Contact</h1>
        <section className="contact-row">
          <h2>Bookings</h2>
          <div className="contact-meta">
            <a href="mailto:bartekholland@gmail.com">bartekholland@gmail.com</a>
            <a href="tel:+31621567341">+31 (0)621567341</a>
          </div>
        </section>
        <section className="contact-row">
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
        <section className="contact-row">
          <h2>Other</h2>
          <div className="contact-meta">
            <a href="mailto:bartekholland@gmail.com">bartekholland@gmail.com</a>
            <a href="tel:+31621567341">+31 (0)6 21 56 73 41</a>
          </div>
        </section>
      </div>
    </CommerceShell>
  )
}

import { ARCHIVES, NAV, SOCIALS } from "@lib/content/bartek"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default async function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 bg-black text-[#f4f1ea]">
      <div className="content-container flex flex-col gap-10 py-12 small:flex-row small:justify-between">
        <div>
          <p className="font-display text-2xl font-bold uppercase">BARTEK</p>
          <p className="mt-2 text-xs uppercase text-[#ffd913]">
            Fuzzrock from Amsterdam
          </p>
        </div>
        <ul className="flex flex-col gap-2 text-sm">
          {NAV.map((item) => (
            <li key={item.href}>
              <LocalizedClientLink href={item.href} className="hover:text-[#ffd913]">
                {item.label}
              </LocalizedClientLink>
            </li>
          ))}
          <li>
            <LocalizedClientLink href="/terms" className="hover:text-[#ffd913]">
              Terms
            </LocalizedClientLink>
          </li>
          <li>
            <LocalizedClientLink href="/privacy" className="hover:text-[#ffd913]">
              Privacy
            </LocalizedClientLink>
          </li>
        </ul>
        <ul className="flex flex-col gap-2 text-sm">
          {Object.entries(ARCHIVES).map(([slug, page]) => (
            <li key={slug}>
              <LocalizedClientLink href={`/archive/${slug}`} className="hover:text-[#ffd913]">
                {page.title}
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-2 text-sm">
          {SOCIALS.map((item) => (
            <li key={item.href}>
              <a href={item.href} className="hover:text-[#ffd913]" target="_blank" rel="noreferrer">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="content-container pb-8 text-xs text-white/50">
        © {new Date().getFullYear()} BARTEK
      </div>
    </footer>
  )
}

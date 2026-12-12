import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { NAV } from "@lib/content/bartek"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import HeaderActions from "@modules/layout/components/header-actions"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav() {
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
  ])

  return (
    <div className="sticky top-0 inset-x-0 z-50">
      <header className="relative mx-auto border-b border-white/10 bg-black text-[#f4f1ea]">
        <nav className="content-container flex h-16 items-center justify-between gap-6">
          <div className="flex h-full items-center small:hidden">
            <SideMenu
              regions={regions}
              locales={locales}
              currentLocale={currentLocale}
            />
          </div>
          <LocalizedClientLink
            href="/"
            className="font-wordmark text-xl uppercase hover:text-[#ffd913]"
            data-testid="nav-store-link"
          >
            BARTEK
          </LocalizedClientLink>
          <ul className="hidden flex-1 items-center justify-center gap-5 text-[11px] uppercase small:flex">
            {NAV.map((item) => (
              <li key={item.href}>
                <LocalizedClientLink href={item.href} className="hover:text-[#ffd913]">
                  {item.label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
          <HeaderActions />
        </nav>
      </header>
    </div>
  )
}

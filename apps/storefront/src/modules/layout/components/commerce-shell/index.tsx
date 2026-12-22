import LocalizedClientLink from "@modules/common/components/localized-client-link"
import HeaderActions from "@modules/layout/components/header-actions"
import SiteMenu from "@modules/layout/components/site-menu"

const CommerceShell = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="commerce-page relative min-h-screen">
      <div className="product-wordmark-bar pointer-events-none fixed inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <LocalizedClientLink
          href="/"
          className="font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none"
        >
          BARTEK
        </LocalizedClientLink>
      </div>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex h-[13vh] min-h-20 items-center justify-end pr-5 sm:pr-8">
        <div className="pointer-events-auto">
          <HeaderActions tone="dark" />
        </div>
      </div>
      <div className="commerce-menu pointer-events-none fixed inset-0 z-30">
        <SiteMenu />
      </div>
      <div className="commerce-page__body">{children}</div>
    </div>
  )
}

export default CommerceShell

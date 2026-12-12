import { Suspense } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"

const CartFallback = () => {
  return (
    <LocalizedClientLink
      href="/cart"
      className="header-tools__cart"
      data-testid="nav-cart-link"
    >
      Cart (0)
    </LocalizedClientLink>
  )
}

const HeaderActions = ({ tone = "light" }: { tone?: "light" | "dark" }) => {
  return (
    <div className={`header-tools ${tone === "dark" ? "header-tools--dark" : ""}`}>
      <LocalizedClientLink
        href="/account"
        className="header-tools__account"
        data-testid="nav-account-link"
      >
        Account
      </LocalizedClientLink>
      <Suspense fallback={<CartFallback />}>
        <CartButton />
      </Suspense>
    </div>
  )
}

export default HeaderActions

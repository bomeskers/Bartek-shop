"use client"

import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import Divider from "@modules/common/components/divider"
import { HttpTypes } from "@medusajs/types"
import { useCartState } from "../components/cart-state"
import ViewCartTracker from "@modules/analytics/components/view-cart-tracker"

const CartTemplate = ({
  customer,
}: {
  customer: HttpTypes.StoreCustomer | null
}) => {
  const { cart } = useCartState()

  return (
    <div className="cart-page copy-page" data-testid="cart-container">
      <ViewCartTracker cart={cart} />
      {cart?.items?.length ? (
        <div className="commerce-cart">
          <div className="flex flex-col">
            {!customer && (
              <>
                <SignInPrompt />
                <Divider />
              </>
            )}
            <ItemsTemplate cart={cart} />
          </div>
          <div className="relative">
            <div className="flex flex-col gap-y-8 sticky top-[calc(13vh+1.5rem)]">
              {cart && cart.region && <Summary cart={cart} />}
            </div>
          </div>
        </div>
      ) : (
        <EmptyCartMessage />
      )}
    </div>
  )
}

export default CartTemplate

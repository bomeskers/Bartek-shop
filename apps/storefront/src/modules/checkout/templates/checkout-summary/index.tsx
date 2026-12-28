"use client"

import { Heading } from "@modules/common/components/ui"
import {
  applyCheckoutPromotions,
  removeCheckoutPromotions,
} from "@lib/data/cart"

import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import { useCheckoutCart } from "@modules/checkout/components/checkout-cart"
import DiscountCode from "@modules/checkout/components/discount-code"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"

const CheckoutSummary = () => {
  const { cart, updateCart, updatingCart, shippingPending } = useCheckoutCart()

  return (
    <div className="checkout-summary flex flex-col gap-y-4">
      <div className="w-full flex flex-col">
        <Heading
          level="h2"
          className="flex flex-row text-3xl-regular items-baseline"
        >
          In your Cart
        </Heading>
        <Divider />
        <CartTotals totals={cart} shippingPending={shippingPending} />
        <ItemsPreviewTemplate cart={cart} />
        <fieldset className="my-6" disabled={updatingCart}>
          <DiscountCode
            cart={cart}
            onApply={(code) =>
              updateCart(() => applyCheckoutPromotions([code]))
            }
            onRemove={(code) =>
              updateCart(() => removeCheckoutPromotions([code]))
            }
          />
        </fieldset>
      </div>
    </div>
  )
}

export default CheckoutSummary

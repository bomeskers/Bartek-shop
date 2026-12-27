"use client"

import { convertToLocale } from "@lib/util/money"
import Divider from "@modules/common/components/divider"
import React from "react"

type CartTotalsProps = {
  totals: {
    total?: number | null
    tax_total?: number | null
    currency_code: string
    item_total?: number | null
    shipping_total?: number | null
    discount_total?: number | null
  }
  shippingLabel?: string
  shippingPending?: boolean
}

const CartTotals: React.FC<CartTotalsProps> = ({
  totals,
  shippingLabel,
  shippingPending,
}) => {
  const {
    currency_code,
    total,
    tax_total,
    item_total,
    shipping_total,
    discount_total,
  } = totals
  const displayTotal = shippingLabel ? item_total ?? 0 : total ?? 0

  return (
    <div className="cart-totals">
      <div className="flex flex-col gap-y-2 txt-medium text-ui-fg-subtle ">
        <div className="flex items-center justify-between">
          <span>Subtotal (incl. VAT)</span>
          <span data-testid="cart-subtotal" data-value={item_total || 0}>
            {convertToLocale({ amount: item_total ?? 0, currency_code })}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Shipping</span>
          <span data-testid="cart-shipping" data-value={shipping_total || 0}>
            {shippingPending
              ? "Updating..."
              : shippingLabel ??
                convertToLocale({ amount: shipping_total ?? 0, currency_code })}
          </span>
        </div>
        {!!discount_total && (
          <div className="flex items-center justify-between">
            <span>Discount</span>
            <span
              className="text-ui-fg-interactive"
              data-testid="cart-discount"
              data-value={discount_total || 0}
            >
              -{" "}
              {convertToLocale({
                amount: discount_total ?? 0,
                currency_code,
              })}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="flex gap-x-1 items-center ">Of which VAT</span>
          <span data-testid="cart-taxes" data-value={tax_total || 0}>
            {shippingPending
              ? "..."
              : convertToLocale({ amount: tax_total ?? 0, currency_code })}
          </span>
        </div>
      </div>
      <Divider />
      <div className="flex items-center justify-between text-ui-fg-base txt-medium ">
        <span>Total</span>
        <span
          className="txt-xlarge-plus"
          data-testid="cart-total"
          data-value={displayTotal || 0}
        >
          {shippingPending
            ? "..."
            : convertToLocale({ amount: displayTotal, currency_code })}
        </span>
      </div>
      <Divider />
    </div>
  )
}

export default CartTotals

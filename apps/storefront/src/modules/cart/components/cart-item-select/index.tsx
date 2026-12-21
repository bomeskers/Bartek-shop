"use client"

import { clx } from "@modules/common/components/ui"
import {
  SelectHTMLAttributes,
  forwardRef,
  useImperativeHandle,
  useRef,
} from "react"

import ChevronDown from "@modules/common/icons/chevron-down"

type NativeSelectProps = {
  placeholder?: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "size">

const CartItemSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(
  (
    {
      placeholder = "Select...",
      className,
      children,
      value,
      defaultValue,
      errors: _errors,
      touched: _touched,
      ...props
    },
    ref
  ) => {
    const innerRef = useRef<HTMLSelectElement>(null)

    useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
      ref,
      () => innerRef.current
    )

    const displayValue =
      value !== undefined && value !== ""
        ? String(value)
        : defaultValue !== undefined && defaultValue !== ""
          ? String(defaultValue)
          : placeholder

    return (
      <div className={clx("cart-qty", className)}>
        <span className="cart-qty__value" aria-hidden="true">
          {displayValue}
        </span>
        <span className="cart-qty__icon" aria-hidden="true">
          <ChevronDown size="12" />
        </span>
        <select
          ref={innerRef}
          value={value}
          defaultValue={defaultValue}
          {...props}
          className="cart-qty__select"
        >
          <option disabled value="">
            {placeholder}
          </option>
          {children}
        </select>
      </div>
    )
  }
)

CartItemSelect.displayName = "CartItemSelect"

export default CartItemSelect

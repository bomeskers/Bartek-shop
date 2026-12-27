"use client"

import {
  CART_UPDATED_EVENT,
  CartUpdatedDetail,
} from "@lib/util/cart-events"
import type { Show } from "@lib/data/shows"
import { HttpTypes } from "@medusajs/types"
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"

type CheckoutCartContextValue = {
  cart: HttpTypes.StoreCart
  setCart: (cart: HttpTypes.StoreCart) => void
  shippingMethods: HttpTypes.StoreCartShippingOption[]
  paymentMethods: { id: string }[]
  upcomingShows: Show[]
}

const CheckoutCartContext = createContext<CheckoutCartContextValue | null>(null)

export const CheckoutCartProvider = ({
  cart: initialCart,
  shippingMethods,
  paymentMethods,
  upcomingShows,
  children,
}: {
  cart: HttpTypes.StoreCart
  shippingMethods: HttpTypes.StoreCartShippingOption[]
  paymentMethods: { id: string }[]
  upcomingShows: Show[]
  children: React.ReactNode
}) => {
  const [cart, setCart] = useState(initialCart)

  useEffect(() => {
    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail
      if (detail?.cart) {
        setCart(detail.cart)
      }
    }

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated)
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated)
  }, [])

  const value = useMemo(
    () => ({
      cart,
      setCart,
      shippingMethods,
      paymentMethods,
      upcomingShows,
    }),
    [cart, shippingMethods, paymentMethods, upcomingShows]
  )

  return (
    <CheckoutCartContext.Provider value={value}>
      {children}
    </CheckoutCartContext.Provider>
  )
}

export const useCheckoutCart = () => {
  const context = useContext(CheckoutCartContext)

  if (!context) {
    throw new Error("useCheckoutCart must be used within CheckoutCartProvider")
  }

  return context
}

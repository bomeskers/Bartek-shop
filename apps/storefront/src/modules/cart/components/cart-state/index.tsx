"use client"

import {
  CART_UPDATED_EVENT,
  CartUpdatedDetail,
} from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"

type CartStateContextValue = {
  cart: HttpTypes.StoreCart | null
  setCart: (cart: HttpTypes.StoreCart | null) => void
}

const CartStateContext = createContext<CartStateContextValue | null>(null)

export const CartStateProvider = ({
  cart: initialCart,
  children,
}: {
  cart: HttpTypes.StoreCart | null
  children: React.ReactNode
}) => {
  const [cart, setCart] = useState(initialCart)

  useEffect(() => {
    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail
      if (detail && "cart" in detail) {
        setCart(detail.cart ?? null)
      }
    }

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated)
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated)
  }, [])

  const value = useMemo(() => ({ cart, setCart }), [cart])

  return (
    <CartStateContext.Provider value={value}>{children}</CartStateContext.Provider>
  )
}

export const useCartState = () => {
  const context = useContext(CartStateContext)

  if (!context) {
    throw new Error("useCartState must be used within CartStateProvider")
  }

  return context
}

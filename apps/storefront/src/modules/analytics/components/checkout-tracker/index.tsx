"use client"

import { trackBeginCheckout } from "@lib/analytics/ecommerce"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useRef } from "react"

const CheckoutTracker = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current || !cart.items?.length) {
      return
    }

    sent.current = true
    trackBeginCheckout(cart)
  }, [cart])

  return null
}

export default CheckoutTracker

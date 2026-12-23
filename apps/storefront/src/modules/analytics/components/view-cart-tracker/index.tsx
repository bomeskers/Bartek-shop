"use client"

import { trackViewCart } from "@lib/analytics/ecommerce"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useRef } from "react"

const ViewCartTracker = ({ cart }: { cart: HttpTypes.StoreCart | null }) => {
  const lastId = useRef<string>("")

  useEffect(() => {
    if (!cart?.items?.length) {
      return
    }

    const signature = `${cart.id}:${cart.items.map((item) => `${item.id}:${item.quantity}`).join(",")}`
    if (lastId.current === signature) {
      return
    }

    lastId.current = signature
    trackViewCart(cart)
  }, [cart])

  return null
}

export default ViewCartTracker

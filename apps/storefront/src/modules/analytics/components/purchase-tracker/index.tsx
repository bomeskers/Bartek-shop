"use client"

import { trackPurchase } from "@lib/analytics/ecommerce"
import { HttpTypes } from "@medusajs/types"
import { useEffect } from "react"

const storageKey = (orderId: string) => `bartek:purchase:${orderId}`

const PurchaseTracker = ({ order }: { order: HttpTypes.StoreOrder }) => {
  useEffect(() => {
    if (!order.id) {
      return
    }

    try {
      if (window.sessionStorage.getItem(storageKey(order.id))) {
        return
      }
      window.sessionStorage.setItem(storageKey(order.id), "1")
    } catch {
      // Private mode can block sessionStorage; still send the event once per mount.
    }

    trackPurchase(order)
  }, [order])

  return null
}

export default PurchaseTracker

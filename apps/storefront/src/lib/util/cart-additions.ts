"use client"

import type { HttpTypes } from "@medusajs/types"
import { useSyncExternalStore } from "react"
import { notifyCartUpdated, type OptimisticCartItem } from "./cart-events"

type Additions = {
  items: OptimisticCartItem[]
  error: string | null
}

const empty: Additions = { items: [], error: null }
let state = empty
let tail = Promise.resolve()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(next: Additions) {
  state = next
  listeners.forEach((listener) => listener())
}

export const useCartAdditions = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => empty
  )

export async function waitForCartAdditions() {
  while (state.items.length) await tail
  return !state.error
}

export function dismissCartError() {
  if (state.error) publish({ ...state, error: null })
}

async function save(item: OptimisticCartItem) {
  const body = new FormData()
  body.set("variant_id", item.variantId)
  body.set("quantity", String(item.quantity))

  const response = await fetch("/cart/add", {
    method: "POST",
    headers: { Accept: "application/json" },
    body,
  })
  if (response.status === 400) return null
  if (!response.ok) throw new Error("Could not confirm cart")

  const { cart }: { cart: HttpTypes.StoreCart } = await response.json()
  if (
    !cart?.id ||
    !cart.items?.some((line) => line.variant_id === item.variantId)
  ) {
    throw new Error("Missing cart item")
  }
  return cart
}

// One writer per tab, including across product-page navigation. The first
// response sets the cart cookie before the next request is sent.
export function addCartItem(item: OptimisticCartItem) {
  if (state.items.some((pending) => pending.variantId === item.variantId))
    return

  publish({
    items: [...state.items, item],
    error: state.items.length ? state.error : null,
  })
  notifyCartUpdated({ openDropdown: true })

  const result = tail.then(async () => {
    let error: string | null = null
    try {
      const cart = await save(item)
      if (cart) {
        // A mini-cart response cannot replace a full cart on the checkout page.
        notifyCartUpdated({ headerCart: cart })
      } else {
        error = `Could not add ${item.title.trim()}. Check availability and try again.`
      }
    } catch {
      error = `Could not confirm ${item.title.trim()}. Check your cart before retrying.`
      notifyCartUpdated()
    }
    publish({
      items: state.items.filter((pending) => pending !== item),
      error: error ?? state.error,
    })
    return error
  })
  tail = result.then(() => undefined)
  return result
}

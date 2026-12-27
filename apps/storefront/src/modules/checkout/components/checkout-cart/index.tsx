"use client"

import {
  CART_UPDATED_EVENT,
  CartUpdatedDetail,
  notifyCartUpdated,
} from "@lib/util/cart-events"
import { isManual } from "@lib/constants"
import { initiatePaymentSession } from "@lib/data/cart"
import { getCheckoutSession } from "@lib/util/checkout-session"
import {
  isPickupAtShowOption,
  PICKUP_SHOW_METADATA_KEYS,
  pickupShowFromMetadata,
} from "@lib/util/pickup-at-show"
import type { Show } from "@lib/data/shows"
import { HttpTypes } from "@medusajs/types"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

export function goToStep(step: "address" | "delivery" | "payment" | "review") {
  const url = new URL(window.location.href)
  url.searchParams.set("step", step)
  window.history.pushState(null, "", url)
}

type CheckoutOptions = {
  shippingMethods: HttpTypes.StoreCartShippingOption[] | null
  paymentMethods: { id: string }[] | null
}
type DeliveryChoice = { methodId: string; showId?: string }
type CartMutation = () => Promise<
  | HttpTypes.StoreCart
  | string
  | {
      cart: HttpTypes.StoreCart
      shippingMethods: CheckoutOptions["shippingMethods"]
      paymentMethods?: CheckoutOptions["paymentMethods"]
    }
>

type CheckoutCartContextValue = {
  cart: HttpTypes.StoreCart
  updateCart: (mutation: CartMutation) => Promise<void>
  updatingCart: boolean
  deliveryChoice: DeliveryChoice | null
  chooseDelivery: (choice: DeliveryChoice) => void
  shippingPending: boolean
  deliveryPending: boolean
  deliveryConfirmed: boolean
  shippingMethods: HttpTypes.StoreCartShippingOption[] | null
  paymentMethods: { id: string }[]
  upcomingShows: Show[] | null
  activeSession?: HttpTypes.StorePaymentSession
  startPayment: (method: string) => Promise<boolean>
  startingPayment: boolean
  paymentError: string | null
}

const CheckoutCartContext = createContext<CheckoutCartContextValue | null>(null)

export const CheckoutCartProvider = ({
  cart: initialCart,
  shippingMethods: initialShipping,
  paymentMethods: initialPayment,
  upcomingShows: showsPromise,
  children,
}: {
  cart: HttpTypes.StoreCart
  shippingMethods: HttpTypes.StoreCartShippingOption[] | null
  paymentMethods: { id: string }[] | null
  upcomingShows: Promise<Show[]>
  children: React.ReactNode
}) => {
  // A new server snapshot (for example after an address change) supersedes
  // local updates belonging to the previous checkout render.
  const [local, setLocal] = useState<{
    source: HttpTypes.StoreCart
    cart: HttpTypes.StoreCart
  } | null>(null)
  const cart = local?.source === initialCart ? local.cart : initialCart
  const [options, setOptions] = useState<
    (CheckoutOptions & { source: HttpTypes.StoreCart }) | null
  >(null)
  const current = options?.source === initialCart ? options : null
  const shippingMethods = current ? current.shippingMethods : initialShipping
  const providers = current ? current.paymentMethods : initialPayment
  const [upcomingShows, setUpcomingShows] = useState<Show[] | null>(null)
  const [draft, setDraft] = useState<DeliveryChoice | null>(null)
  const [updatingCart, setUpdatingCart] = useState(false)
  const [startingPayment, setStartingPayment] = useState(false)
  const [failedCart, setFailedCart] = useState<HttpTypes.StoreCart | null>(null)
  const paymentError = failedCart === cart ? "Could not start payment." : null
  const updating = useRef(false)
  const starting = useRef(false)
  const revision = useRef(0)

  useEffect(() => {
    let cancelled = false
    showsPromise.then((shows) => {
      if (!cancelled) setUpcomingShows(shows)
    })
    return () => {
      cancelled = true
    }
  }, [showsPromise])

  useLayoutEffect(() => {
    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail
      if (detail?.cart?.id === initialCart.id) {
        revision.current++
        setLocal({ source: initialCart, cart: detail.cart })
      }
    }

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated)
    return () => {
      revision.current++
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated)
    }
  }, [initialCart])

  const updateCart = useCallback(
    async (mutation: CartMutation) => {
      if (updating.current)
        throw new Error("Please wait for the cart to update.")
      updating.current = true
      setUpdatingCart(true)
      const version = ++revision.current
      try {
        const updated = await mutation()
        if (typeof updated === "string") throw new Error(updated)
        if (version !== revision.current)
          throw new Error("Cart changed. Please try again.")
        if ("cart" in updated) {
          if ("paymentMethods" in updated) setDraft(null)
          setOptions({
            source: initialCart,
            shippingMethods: updated.shippingMethods,
            paymentMethods:
              updated.paymentMethods === undefined
                ? providers
                : updated.paymentMethods,
          })
          notifyCartUpdated({ cart: updated.cart })
        } else {
          notifyCartUpdated({ cart: updated })
        }
      } finally {
        updating.current = false
        setUpdatingCart(false)
      }
    },
    [initialCart, providers]
  )

  const shippingOption = shippingMethods?.find(
    (option) => option.id === cart.shipping_methods?.at(-1)?.shipping_option_id
  )
  const draftOption = shippingMethods?.find(({ id }) => id === draft?.methodId)
  const deliveryChoice = draftOption ? draft : null
  const selected = draftOption ?? shippingOption
  const pickupSelected = isPickupAtShowOption(selected)
  const shippingPending = Boolean(
    deliveryChoice && deliveryChoice.methodId !== shippingOption?.id
  )
  const savedShowId = pickupShowFromMetadata(cart.metadata)?.id
  const showId = deliveryChoice?.showId ?? savedShowId
  const deliveryValid = Boolean(
    selected &&
      cart.email &&
      cart.shipping_address?.address_1 &&
      (!pickupSelected || upcomingShows?.some((show) => show.id === showId))
  )
  const deliveryConfirmed =
    deliveryValid &&
    !shippingPending &&
    (pickupSelected
      ? showId === savedShowId
      : !PICKUP_SHOW_METADATA_KEYS.some((key) => cart.metadata?.[key]))
  const deliveryPending = deliveryValid && !deliveryConfirmed
  const paymentMethods = (providers ?? []).filter(({ id }) => !isManual(id))
  const session = getCheckoutSession(cart)
  const activeSession = paymentMethods.some(
    ({ id }) => id === session?.provider_id
  )
    ? session
    : undefined

  // Both background preparation and an explicit choice use this single gate.
  // A cart mutation invalidates the response even before the mutation returns.
  const startPayment = useCallback(
    async (method: string) => {
      if (!deliveryConfirmed || updating.current || starting.current)
        return false
      if (activeSession?.provider_id === method) return true
      const version = revision.current
      starting.current = true
      setStartingPayment(true)
      setFailedCart(null)
      try {
        const next = await initiatePaymentSession(cart, { provider_id: method })
        if (version !== revision.current) return false
        notifyCartUpdated({ cart: next })
        return true
      } catch {
        if (version === revision.current) {
          setFailedCart(cart)
        }
        return false
      } finally {
        starting.current = false
        setStartingPayment(false)
      }
    },
    [activeSession, cart, deliveryConfirmed]
  )

  const value = {
    cart,
    updateCart,
    updatingCart,
    deliveryChoice,
    chooseDelivery: setDraft,
    shippingPending,
    deliveryPending,
    deliveryConfirmed,
    shippingMethods,
    paymentMethods,
    upcomingShows,
    activeSession,
    startPayment,
    startingPayment,
    paymentError,
  }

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

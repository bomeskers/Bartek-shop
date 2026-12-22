"use client"

import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Transition,
} from "@headlessui/react"
import { retrieveHeaderCart } from "@lib/data/cart"
import {
  applyOptimisticCartItem,
  CART_UPDATED_EVENT,
  CartUpdatedDetail,
} from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { XMark } from "@medusajs/icons"
import { Button } from "@modules/common/components/ui"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import { usePathname } from "next/navigation"
import { Fragment, useCallback, useEffect, useRef, useState } from "react"

const countItems = (cart?: HttpTypes.StoreCart | null) =>
  cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

const CartDropdown = ({
  cart: serverCart,
}: {
  cart?: HttpTypes.StoreCart | null
}) => {
  // Statically rendered pages can't read the cart cookie, so the cart is loaded in the browser.
  const [clientCart, setClientCart] = useState<
    HttpTypes.StoreCart | null | undefined
  >(undefined)
  const cartState = clientCart !== undefined ? clientCart : serverCart
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [isCartUpdating, setIsCartUpdating] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const dismissedRef = useRef(false)
  const activeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )

  const clearActiveTimer = useCallback(() => {
    if (activeTimerRef.current) {
      clearTimeout(activeTimerRef.current)
      activeTimerRef.current = undefined
    }
  }, [])

  const open = () => {
    dismissedRef.current = false
    setCartDropdownOpen(true)
  }
  const close = useCallback(() => {
    dismissedRef.current = true
    clearActiveTimer()
    setCartDropdownOpen(false)
  }, [clearActiveTimer])

  const totalItems = countItems(cartState)

  const subtotal = cartState?.item_total ?? 0
  const itemRef = useRef<number>(countItems(serverCart))
  const hasLoadedRef = useRef(false)
  const confirmedCartRef = useRef<HttpTypes.StoreCart | null | undefined>(
    serverCart
  )
  const cartVersionRef = useRef(0)
  const pathname = usePathname()
  const pathnameRef = useRef(pathname)

  useEffect(() => {
    pathnameRef.current = pathname
  }, [pathname])

  const timedOpen = () => {
    clearActiveTimer()
    open()
    activeTimerRef.current = setTimeout(close, 5000)
  }

  const openAndCancel = () => {
    clearActiveTimer()
    open()
  }

  useEffect(() => {
    let cancelled = false

    const load = (openDropdown = false) => {
      const version = cartVersionRef.current
      return retrieveHeaderCart()
        .then((cart) => {
          if (cancelled || version !== cartVersionRef.current) {
            return
          }

          const nextCount = countItems(cart)
          const shouldOpen =
            (openDropdown ||
              (hasLoadedRef.current && nextCount !== itemRef.current)) &&
            !pathnameRef.current.includes("/cart")

          itemRef.current = nextCount
          hasLoadedRef.current = true
          confirmedCartRef.current = cart
          setClientCart(cart)
          setIsCartUpdating(false)

          if (shouldOpen && !dismissedRef.current) {
            timedOpen()
          }
        })
        .catch(() => {
          if (!cancelled && version === cartVersionRef.current) {
            setIsCartUpdating(false)
          }
        })
    }

    load()

    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail

      if (typeof detail?.pending === "boolean") {
        setIsCartUpdating(detail.pending)
      }

      if (detail?.revert) {
        cartVersionRef.current += 1
        const restored = confirmedCartRef.current ?? null
        itemRef.current = countItems(restored)
        setClientCart(restored)
        setIsCartUpdating(false)
        return
      }

      if (detail?.optimisticItem) {
        cartVersionRef.current += 1
        setClientCart((current) => {
          const base =
            current !== undefined ? current : confirmedCartRef.current ?? null
          const nextCart = applyOptimisticCartItem(base, detail.optimisticItem!)
          itemRef.current = countItems(nextCart)
          hasLoadedRef.current = true
          return nextCart
        })

        if (
          detail.openDropdown &&
          !pathnameRef.current.includes("/cart")
        ) {
          timedOpen()
        }
        return
      }

      if (detail?.cart) {
        const nextCount = countItems(detail.cart)
        const shouldOpen =
          (!!detail.openDropdown ||
            (hasLoadedRef.current && nextCount !== itemRef.current)) &&
          !pathnameRef.current.includes("/cart")

        cartVersionRef.current += 1
        itemRef.current = nextCount
        hasLoadedRef.current = true
        confirmedCartRef.current = detail.cart
        setClientCart(detail.cart)
        setIsCartUpdating(false)

        if (shouldOpen && !dismissedRef.current) {
          timedOpen()
        }
        return
      }

      load(!!detail?.openDropdown)
    }

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated)
    return () => {
      cancelled = true
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated)
    }
    // timedOpen is recreated each render; the listener should stay mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Clean up the timer when the component unmounts
  useEffect(() => {
    return () => {
      clearActiveTimer()
    }
  }, [clearActiveTimer])

  useEffect(() => {
    if (!cartDropdownOpen) {
      return
    }

    const onPointerDown = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        close()
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close()
      }
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("click", onPointerDown)
    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("click", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [cartDropdownOpen, close])

  return (
    <div
      ref={rootRef}
      className="h-full z-50"
      onMouseEnter={openAndCancel}
      onMouseLeave={close}
    >
      <Popover className="relative h-full">
        <PopoverButton className="header-tools__trigger h-full">
          <LocalizedClientLink
            className="header-tools__cart"
            href="/cart"
            data-testid="nav-cart-link"
          >
            Cart ({totalItems})
          </LocalizedClientLink>
        </PopoverButton>
        <Transition
          show={cartDropdownOpen}
          as={Fragment}
          enter="transition ease-out duration-200"
          enterFrom="opacity-0 translate-y-1"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-1"
        >
          <PopoverPanel
            static
            className="mini-cart absolute right-0 top-[calc(100%+12px)]"
            data-testid="nav-cart-dropdown"
          >
            <div className="mini-cart__head">
              <h3 className="mini-cart__title">Cart</h3>
              <button
                type="button"
                className="mini-cart__close"
                onClick={close}
                aria-label="Close cart"
                data-testid="close-cart-dropdown"
              >
                <XMark />
              </button>
            </div>
            {cartState && cartState.items?.length ? (
              <>
                <div className="mini-cart__list overflow-y-scroll no-scrollbar">
                  {cartState.items
                    .sort((a, b) => {
                      return (a.created_at ?? "") > (b.created_at ?? "")
                        ? -1
                        : 1
                    })
                    .map((item) => (
                      <div
                        className="mini-cart__item"
                        key={item.id}
                        data-testid="cart-item"
                      >
                        <LocalizedClientLink
                          href={`/products/${item.product_handle}`}
                          className="mini-cart__thumb"
                        >
                          <Thumbnail
                            thumbnail={item.thumbnail}
                            images={item.variant?.product?.images}
                            size="square"
                          />
                        </LocalizedClientLink>
                        <div className="mini-cart__info">
                          <div className="mini-cart__row">
                            <div className="mini-cart__meta">
                              <h3 className="mini-cart__item-title">
                                <LocalizedClientLink
                                  href={`/products/${item.product_handle}`}
                                  data-testid="product-link"
                                >
                                  {item.title}
                                </LocalizedClientLink>
                              </h3>
                              <LineItemOptions
                                variant={item.variant}
                                data-testid="cart-item-variant"
                                data-value={item.variant}
                              />
                              <span
                                className="mini-cart__qty"
                                data-testid="cart-item-quantity"
                                data-value={item.quantity}
                              >
                                Quantity: {item.quantity}
                              </span>
                            </div>
                            <div className="mini-cart__price">
                              <LineItemPrice
                                item={item}
                                style="tight"
                                currencyCode={cartState.currency_code}
                              />
                            </div>
                          </div>
                          {item.id.startsWith("optimistic-") ? null : (
                            <DeleteButton
                              id={item.id}
                              className="mt-1"
                              data-testid="cart-item-remove-button"
                            >
                              Remove
                            </DeleteButton>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
                <div className="mini-cart__foot">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-ui-fg-base font-semibold">
                      Subtotal{" "}
                      <span className="font-normal">(incl. btw)</span>
                    </span>
                    <span
                      className="text-large-semi"
                      data-testid="cart-subtotal"
                      data-value={subtotal}
                    >
                      {convertToLocale({
                        amount: subtotal,
                        currency_code: cartState.currency_code,
                      })}
                    </span>
                  </div>
                  {isCartUpdating ? (
                    <div className="mini-cart__cta">
                      <Button
                        className="w-full"
                        size="large"
                        isLoading
                        data-testid="go-to-cart-button"
                      >
                        Go to cart
                      </Button>
                    </div>
                  ) : (
                    <LocalizedClientLink href="/cart" className="mini-cart__cta">
                      <Button
                        className="w-full"
                        size="large"
                        data-testid="go-to-cart-button"
                      >
                        Go to cart
                      </Button>
                    </LocalizedClientLink>
                  )}
                </div>
              </>
            ) : (
              <div>
                <div className="mini-cart__empty">
                  <span>Your shopping bag is empty.</span>
                  <div>
                    <LocalizedClientLink href="/merch">
                      <>
                        <span className="sr-only">Go to merch page</span>
                        <Button onClick={close}>Explore products</Button>
                      </>
                    </LocalizedClientLink>
                  </div>
                </div>
              </div>
            )}
          </PopoverPanel>
        </Transition>
      </Popover>
    </div>
  )
}

export default CartDropdown

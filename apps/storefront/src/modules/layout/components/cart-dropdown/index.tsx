"use client"

import { Dialog, Transition } from "@headlessui/react"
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
import {
  Fragment,
  MouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"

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
  const dismissedRef = useRef(false)

  const open = useCallback(() => {
    dismissedRef.current = false
    setCartDropdownOpen(true)
  }, [])
  const close = useCallback(() => {
    dismissedRef.current = true
    setCartDropdownOpen(false)
  }, [])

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
  const previousPathnameRef = useRef(pathname)

  useEffect(() => {
    pathnameRef.current = pathname

    if (previousPathnameRef.current !== pathname) {
      previousPathnameRef.current = pathname
      setCartDropdownOpen(false)
    }
  }, [pathname])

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
            open()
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
          open()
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
          open()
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
  }, [open])

  const onCartClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return
    }

    event.preventDefault()
    if (cartDropdownOpen) {
      close()
      return
    }

    open()
  }

  return (
    <>
      <LocalizedClientLink
        className="header-tools__cart"
        href="/cart"
        data-testid="nav-cart-link"
        aria-expanded={cartDropdownOpen}
        aria-controls="mini-cart-drawer"
        onClick={onCartClick}
      >
        Cart ({totalItems})
      </LocalizedClientLink>
      <Transition appear show={cartDropdownOpen} as={Fragment}>
        <Dialog
          as="div"
          id="mini-cart-drawer"
          className="mini-cart-drawer"
          onClose={close}
        >
          <Transition.Child
            as={Fragment}
            enter="mini-cart-drawer__veil-motion"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="mini-cart-drawer__veil-motion"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="mini-cart-drawer__veil" onClick={close} />
          </Transition.Child>

          <div className="mini-cart-drawer__viewport">
            <Transition.Child
              as={Fragment}
              enter="mini-cart-drawer__panel-motion"
              enterFrom="translate-x-full"
              enterTo="translate-x-0"
              leave="mini-cart-drawer__panel-motion"
              leaveFrom="translate-x-0"
              leaveTo="translate-x-full"
            >
              <Dialog.Panel
                className="mini-cart"
                data-testid="nav-cart-dropdown"
              >
                <div className="mini-cart__head">
                  <Dialog.Title className="mini-cart__title">Cart</Dialog.Title>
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
                              onClick={close}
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
                                      onClick={close}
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
                        <LocalizedClientLink
                          href="/cart"
                          className="mini-cart__cta"
                          onClick={close}
                        >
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
                  <div className="mini-cart__empty">
                    <span>Your shopping bag is empty.</span>
                    <div>
                      <LocalizedClientLink href="/merch" onClick={close}>
                        <>
                          <span className="sr-only">Go to merch page</span>
                          <Button onClick={close}>Explore products</Button>
                        </>
                      </LocalizedClientLink>
                    </div>
                  </div>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition>
    </>
  )
}

export default CartDropdown

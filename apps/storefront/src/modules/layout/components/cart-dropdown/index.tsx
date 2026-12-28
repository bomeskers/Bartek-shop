"use client"

import { Dialog, Transition } from "@headlessui/react"
import { retrieveHeaderCart } from "@lib/data/cart"
import {
  dismissCartError,
  useCartAdditions,
  waitForCartAdditions,
} from "@lib/util/cart-additions"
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
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import { usePathname, useRouter } from "next/navigation"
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
  const additions = useCartAdditions()
  const isCartUpdating = additions.items.length > 0
  const cartState = additions.items.reduce<
    HttpTypes.StoreCart | null | undefined
  >(applyOptimisticCartItem, clientCart !== undefined ? clientCart : serverCart)
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [goAfterSave, setGoAfterSave] = useState(false)
  const router = useRouter()

  const open = useCallback(() => {
    setCartDropdownOpen(true)
  }, [])
  const close = useCallback(() => {
    dismissCartError()
    setGoAfterSave(false)
    setCartDropdownOpen(false)
  }, [])

  const totalItems = countItems(cartState)

  const subtotal = cartState?.item_total ?? 0
  const cartVersionRef = useRef(0)
  const pathname = usePathname()
  const previousPathnameRef = useRef(pathname)

  useEffect(() => {
    if (previousPathnameRef.current !== pathname) {
      previousPathnameRef.current = pathname
      close()
    }
  }, [pathname, close])

  useEffect(() => {
    if (!goAfterSave) return
    let cancelled = false
    void waitForCartAdditions().then((saved) => {
      if (cancelled) return
      if (!saved) {
        setGoAfterSave(false)
        return
      }
      close()
      router.push("/cart")
    })
    return () => {
      cancelled = true
    }
  }, [close, goAfterSave, router])

  useEffect(() => {
    let cancelled = false

    const load = () => {
      const version = ++cartVersionRef.current
      return retrieveHeaderCart()
        .then((cart) => {
          if (cart && !cancelled && version === cartVersionRef.current) {
            setClientCart(cart)
          }
        })
        .catch(() => undefined)
    }

    load()

    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail

      if (detail?.openDropdown) open()
      if (detail && ("cart" in detail || detail.headerCart)) {
        cartVersionRef.current += 1
        setClientCart(detail.headerCart ?? detail.cart ?? null)
      } else if (!detail?.openDropdown) {
        load()
      }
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
        prefetch={false}
        aria-live="polite"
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
                {additions.error && (
                  <p
                    role="alert"
                    className="txt-medium"
                    data-testid="cart-add-error"
                  >
                    {additions.error}
                  </p>
                )}
                {cartState && cartState.items?.length ? (
                  <>
                    <div className="mini-cart__list overflow-y-scroll no-scrollbar">
                      {[...cartState.items]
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
                                  <span
                                    className="txt-medium inline-block text-ui-fg-subtle w-full overflow-hidden text-ellipsis"
                                    data-testid="cart-item-variant"
                                  >
                                    Variant:{" "}
                                    {item.variant_title ?? item.variant?.title}
                                  </span>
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
                              {!isCartUpdating && (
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
                          <span className="font-normal">(incl. VAT)</span>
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
                      <div className="mini-cart__cta">
                        <Button
                          className="w-full"
                          size="large"
                          disabled={goAfterSave}
                          aria-busy={goAfterSave}
                          data-testid="go-to-cart-button"
                          onClick={() => {
                            if (isCartUpdating) {
                              setGoAfterSave(true)
                            } else {
                              close()
                              router.push("/cart")
                            }
                          }}
                        >
                          {goAfterSave ? "Saving cart..." : "Go to cart"}
                        </Button>
                      </div>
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

"use client"

import {
  trackSelectItem,
  trackViewItemList,
} from "@lib/analytics/ecommerce"
import { ProductSlide } from "@lib/util/product-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import ProductImageSlider from "@modules/products/components/product-image-slider"
import { useEffect, useRef } from "react"

export type MerchCard = {
  id: string
  title: string
  subtitle: string | null
  handle: string
  price: string | null
  priceNumber: number | null
  currencyCode: string
  images: ProductSlide[]
}

const merchItem = (product: MerchCard, index: number) => ({
  item_id: product.id,
  item_name: product.title,
  item_brand: "BARTEK",
  price: product.priceNumber ?? undefined,
  quantity: 1,
  index,
})

const TAP_SLOP = 8
const MOMENTUM_DECAY = 0.92
const MOMENTUM_STOP = 0.35
const MAX_VELOCITY = 1.6
const MIN_TOUCH_DT = 8

const menuOpen = () => Boolean(document.querySelector(".home-mark.is-open"))

const MerchStage = ({ products }: { products: MerchCard[] }) => {
  const railRef = useRef<HTMLDivElement>(null)
  const listed = useRef(false)

  useEffect(() => {
    if (listed.current) {
      return
    }

    listed.current = true
    trackViewItemList(products.map(merchItem))
  }, [products])

  useEffect(() => {
    const rail = railRef.current
    if (!rail) {
      return
    }

    const onWheel = (event: WheelEvent) => {
      if (menuOpen()) {
        return
      }

      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rail.clientWidth : 1
      const deltaX = event.deltaX * unit
      const deltaY = event.deltaY * unit
      const delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX
      if (!delta) {
        return
      }

      event.preventDefault()
      rail.scrollLeft += delta
    }

    let axis: "x" | "y" | null = null
    let startX = 0
    let startY = 0
    let startScroll = 0
    let lastY = 0
    let lastT = 0
    let velocity = 0
    let suppressClick = false
    let frame = 0

    const stopMomentum = () => {
      if (!frame) {
        return
      }

      cancelAnimationFrame(frame)
      frame = 0
    }

    const runMomentum = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return
      }

      let speed = velocity * 16
      const step = () => {
        speed *= MOMENTUM_DECAY
        if (Math.abs(speed) < MOMENTUM_STOP) {
          frame = 0
          return
        }

        const before = rail.scrollLeft
        rail.scrollLeft = before + speed
        if (rail.scrollLeft === before) {
          frame = 0
          return
        }

        frame = requestAnimationFrame(step)
      }

      frame = requestAnimationFrame(step)
    }

    const onTouchStart = (event: TouchEvent) => {
      if (menuOpen() || event.touches.length !== 1) {
        return
      }

      stopMomentum()
      suppressClick = false
      const touch = event.touches[0]
      startX = touch.clientX
      startY = lastY = touch.clientY
      startScroll = rail.scrollLeft
      lastT = event.timeStamp
      velocity = 0
      axis = null
    }

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (menuOpen() || event.touches.length !== 1 || !touch) {
        return
      }

      const dx = touch.clientX - startX
      const dy = touch.clientY - startY

      if (!axis) {
        if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) {
          return
        }

        axis = Math.abs(dy) > Math.abs(dx) ? "y" : "x"
      }

      if (axis !== "y") {
        return
      }

      event.preventDefault()
      const now = event.timeStamp
      const nextVelocity =
        (touch.clientY - lastY) / Math.max(now - lastT, MIN_TOUCH_DT)
      velocity = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, nextVelocity))
      lastY = touch.clientY
      lastT = now
      rail.scrollLeft = startScroll + dy
      suppressClick = true
    }

    const onTouchEnd = () => {
      if (axis === "y" && Math.abs(velocity) > 0.05) {
        runMomentum()
      }

      axis = null
    }

    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClick) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      suppressClick = false
    }

    window.addEventListener("wheel", onWheel, { passive: false })
    rail.addEventListener("touchstart", onTouchStart, { passive: true })
    rail.addEventListener("touchmove", onTouchMove, { passive: false })
    rail.addEventListener("touchend", onTouchEnd)
    rail.addEventListener("touchcancel", onTouchEnd)
    rail.addEventListener("click", onClickCapture, true)

    return () => {
      stopMomentum()
      window.removeEventListener("wheel", onWheel)
      rail.removeEventListener("touchstart", onTouchStart)
      rail.removeEventListener("touchmove", onTouchMove)
      rail.removeEventListener("touchend", onTouchEnd)
      rail.removeEventListener("touchcancel", onTouchEnd)
      rail.removeEventListener("click", onClickCapture, true)
    }
  }, [])

  return (
    <div className="relative h-full w-full overflow-hidden bg-black text-[#f4f1ea]">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <h1 className="m-0 leading-none">
          <LocalizedClientLink
            href="/"
            className="font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none text-white"
          >
            BARTEK
          </LocalizedClientLink>
        </h1>
      </div>
      <div className="merch-window">
        <div ref={railRef} className="merch-rail" aria-label="Merch">
          {products.map((product, index) => (
            <article key={product.id} className="merch-card">
              <ProductImageSlider
                images={product.images}
                alt={product.title}
                href={`/products/${product.handle}`}
                imageClassName="merch-card__image"
                className="merch-card__slider"
                onNavigate={() => trackSelectItem(merchItem(product, index))}
              />
              <LocalizedClientLink
                href={`/products/${product.handle}`}
                className="merch-card__meta"
                onClick={() => trackSelectItem(merchItem(product, index))}
              >
                <span className="merch-card__copy">
                  <span className="merch-card__title">{product.title}</span>
                  {product.subtitle ? (
                    <span className="merch-card__subtitle">{product.subtitle}</span>
                  ) : null}
                </span>
                {product.price && (
                  <span className="merch-card__price">{product.price}</span>
                )}
              </LocalizedClientLink>
            </article>
          ))}
        </div>
      </div>
      <SiteMenu />
    </div>
  )
}

export default MerchStage

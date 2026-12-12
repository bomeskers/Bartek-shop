"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import { useEffect, useRef } from "react"

export type MerchCard = {
  id: string
  title: string
  handle: string
  price: string | null
  image: string | null
}

const MerchStage = ({ products }: { products: MerchCard[] }) => {
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = railRef.current
    if (!rail) {
      return
    }

    const onWheel = (event: WheelEvent) => {
      if (document.querySelector(".home-mark.is-open")) {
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

    window.addEventListener("wheel", onWheel, { passive: false })
    return () => window.removeEventListener("wheel", onWheel)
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
          {products.map((product) => (
            <LocalizedClientLink
              key={product.id}
              href={`/products/${product.handle}`}
              className="merch-card"
            >
              {product.image ? (
                <img
                  src={product.image}
                  alt=""
                  className="merch-card__image"
                  draggable={false}
                />
              ) : (
                <span className="merch-card__image" />
              )}
              <span className="merch-card__meta">
                <span className="merch-card__title">{product.title}</span>
                {product.price && (
                  <span className="merch-card__price">{product.price}</span>
                )}
              </span>
            </LocalizedClientLink>
          ))}
        </div>
      </div>
      <SiteMenu />
    </div>
  )
}

export default MerchStage

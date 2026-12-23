"use client"

import { ProductSlide } from "@lib/util/product-images"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"
import {
  KeyboardEvent,
  PointerEvent,
  TransitionEvent,
  useRef,
  useState,
} from "react"

type ProductImageSliderProps = {
  images: ProductSlide[]
  alt: string
  href?: string
  imageClassName?: string
  enableSwipe?: boolean
  className?: string
  onNavigate?: () => void
}

type SliderSelection = {
  key: string
  index: number
  track: number
  animate: boolean
}

const SWIPE_DISTANCE = 40

const padCount = (value: number) => String(value).padStart(2, "0")

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

const Chevron = ({ direction }: { direction: "prev" | "next" }) => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
  >
    <path
      d={direction === "prev" ? "M11 4L6 9L11 14" : "M7 4L12 9L7 14"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const ProductImageSlider = ({
  images,
  alt,
  href,
  imageClassName,
  enableSwipe = false,
  className,
  onNavigate,
}: ProductImageSliderProps) => {
  const imageKey = images.map((image) => image.id).join("|")
  const count = images.length
  const hasMany = count > 1
  const startTrack = hasMany ? 1 : 0
  const [selection, setSelection] = useState<SliderSelection>({
    key: imageKey,
    index: 0,
    track: startTrack,
    animate: false,
  })
  const startX = useRef<number | null>(null)
  const swiped = useRef(false)
  const inSync = selection.key === imageKey
  const index = inSync ? selection.index : 0
  const track = inSync ? selection.track : startTrack
  const animate = inSync ? selection.animate : false
  const slides = hasMany
    ? [
        { ...images[count - 1], id: `${images[count - 1].id}-clone-start` },
        ...images,
        { ...images[0], id: `${images[0].id}-clone-end` },
      ]
    : images

  const goBy = (delta: number) => {
    if (!count) {
      return
    }

    const nextIndex = (index + delta + count) % count
    const currentTrack =
      track === 0 ? count : track === count + 1 ? 1 : track

    if (!hasMany || prefersReducedMotion()) {
      setSelection({
        key: imageKey,
        index: nextIndex,
        track: hasMany ? nextIndex + 1 : 0,
        animate: false,
      })
      return
    }

    setSelection({
      key: imageKey,
      index: nextIndex,
      track: currentTrack + delta,
      animate: true,
    })
  }

  const onTrackTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || !hasMany) {
      return
    }

    if (track === 0) {
      setSelection({
        key: imageKey,
        index: count - 1,
        track: count,
        animate: false,
      })
      return
    }

    if (track === count + 1) {
      setSelection({
        key: imageKey,
        index: 0,
        track: 1,
        animate: false,
      })
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!enableSwipe || !hasMany) {
      return
    }

    startX.current = event.clientX
    swiped.current = false
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (startX.current == null) {
      return
    }

    const delta = event.clientX - startX.current
    startX.current = null

    if (Math.abs(delta) < SWIPE_DISTANCE) {
      return
    }

    swiped.current = true
    goBy(delta < 0 ? 1 : -1)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasMany) {
      return
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault()
      goBy(-1)
    }

    if (event.key === "ArrowRight") {
      event.preventDefault()
      goBy(1)
    }
  }

  const media = slides.length ? (
    <div
      className={clx("product-slider__track", !animate && "is-instant")}
      style={{ transform: `translateX(-${track * 100}%)` }}
      onTransitionEnd={onTrackTransitionEnd}
    >
      {slides.map((image, slideIndex) => (
        <img
          key={image.id}
          src={image.url}
          alt={slideIndex === track ? alt : ""}
          className={imageClassName}
          draggable={false}
        />
      ))}
    </div>
  ) : (
    <span className={imageClassName} />
  )

  return (
    <div
      className={clx("product-slider", className)}
      role={hasMany ? "region" : undefined}
      aria-roledescription={hasMany ? "carousel" : undefined}
      aria-label={hasMany ? alt : undefined}
      tabIndex={hasMany ? 0 : undefined}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        startX.current = null
      }}
      onClickCapture={(event) => {
        if (!swiped.current) {
          return
        }

        event.preventDefault()
        event.stopPropagation()
        swiped.current = false
      }}
    >
      {href ? (
        <LocalizedClientLink
          href={href}
          className="product-slider__media"
          aria-label={alt}
          onClick={onNavigate}
        >
          {media}
        </LocalizedClientLink>
      ) : (
        <div className="product-slider__media">{media}</div>
      )}
      {hasMany ? (
        <div className="product-slider__controls">
          <button
            type="button"
            className="product-slider__nav"
            aria-label="Previous image"
            onClick={() => goBy(-1)}
          >
            <Chevron direction="prev" />
          </button>
          <p className="product-slider__count" aria-live="polite">
            {padCount(index + 1)} / {padCount(count)}
          </p>
          <button
            type="button"
            className="product-slider__nav"
            aria-label="Next image"
            onClick={() => goBy(1)}
          >
            <Chevron direction="next" />
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default ProductImageSlider

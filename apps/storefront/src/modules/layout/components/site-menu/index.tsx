"use client"

import { NAV } from "@lib/content/bartek"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { usePathname } from "next/navigation"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

const MENU = [
  ...NAV.filter((item) => item.href !== "/"),
  { label: "Cart", href: "/cart" },
]

const LOOP = 11
const MIDDLE = 5
const COPIES = Array.from({ length: LOOP }, (_, copy) => copy)

const pageIndexFor = (pathname: string) => {
  const index = MENU.findIndex((item) => {
    return (
      pathname === item.href ||
      pathname.endsWith(item.href) ||
      pathname.includes(`${item.href}/`)
    )
  })

  return index >= 0 ? index : 0
}

const SiteMenu = () => {
  const pathname = usePathname()
  const pageIndex = useMemo(() => pageIndexFor(pathname), [pathname])
  const [open, setOpen] = useState(false)
  const [placed, setPlaced] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef(pageIndex)
  const jumpingRef = useRef(false)
  const frameRef = useRef(0)
  const snapTimerRef = useRef(0)
  const copyHeightRef = useRef(0)
  const itemHeightRef = useRef(0)
  const markRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const mark = markRef.current
    const photo = document.querySelector<HTMLElement>(
      ".product-page .product-photo"
    )
    const stage = document.querySelector<HTMLElement>(
      ".product-page .product-stage"
    )
    if (!mark || !photo || !stage) {
      return
    }

    const place = () => {
      if (open) {
        mark.style.top = ""
        return
      }

      const rect = photo.getBoundingClientRect()
      mark.style.top = `${rect.top + rect.height / 2}px`
    }

    place()
    stage.addEventListener("scroll", place, { passive: true })
    window.addEventListener("resize", place)
    return () => {
      stage.removeEventListener("scroll", place)
      window.removeEventListener("resize", place)
      mark.style.top = ""
    }
  }, [open])

  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", open)
    return () => document.documentElement.classList.remove("menu-open")
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false)
        return
      }

      const scroller = scrollerRef.current
      if (!scroller) {
        return
      }

      const item = scroller.querySelector<HTMLElement>(".home-menu-item")
      const step = item?.offsetHeight ?? 0
      if (!step) {
        return
      }

      if (event.key === "ArrowDown") {
        event.preventDefault()
        scroller.scrollBy({ top: step, behavior: "smooth" })
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        scroller.scrollBy({ top: -step, behavior: "smooth" })
      }
    }

    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  const markCurrent = (index: number) => {
    const scroller = scrollerRef.current
    if (!scroller || index === activeRef.current) {
      return
    }

    activeRef.current = index
    scroller.querySelectorAll<HTMLElement>(".home-menu-link").forEach((link) => {
      const item = link.closest<HTMLElement>(".home-menu-item")
      if (Number(item?.dataset.index) === index) {
        link.setAttribute("aria-current", "true")
      } else {
        link.removeAttribute("aria-current")
      }
    })
  }

  const syncMetrics = (scroller: HTMLElement) => {
    const copy = scroller.querySelector<HTMLElement>("[data-copy='0']")
    const item = scroller.querySelector<HTMLElement>(".home-menu-item")
    const copyHeight = copy?.offsetHeight ?? 0
    const itemHeight = item?.offsetHeight ?? 0
    if (copyHeight) {
      copyHeightRef.current = copyHeight
    }
    if (itemHeight) {
      itemHeightRef.current = itemHeight
      scroller.style.setProperty("--menu-slot", `${itemHeight}px`)
    }
  }

  const updateActive = () => {
    const scroller = scrollerRef.current
    const copyHeight = copyHeightRef.current
    const itemHeight = itemHeightRef.current
    if (!scroller || !copyHeight || !itemHeight) {
      return
    }

    const center = scroller.scrollTop + scroller.clientHeight / 2
    const within = ((center % copyHeight) + copyHeight) % copyHeight
    let index = Math.round((within - itemHeight / 2) / itemHeight)
    const last = MENU.length - 1
    if (index < 0) {
      index = 0
    }
    if (index > last) {
      index = last
    }
    markCurrent(index)
  }

  const loopedTop = (top: number) => {
    const height = copyHeightRef.current
    if (!height) {
      return top
    }

    return height * MIDDLE + (((top % height) + height) % height)
  }

  // Keep the loop in the middle copy. The shift is an exact number of copies,
  // so the same row stays put and a fast flick never runs off the end.
  const wrapToMiddle = (scroller: HTMLElement) => {
    const height = copyHeightRef.current
    if (!height || jumpingRef.current) {
      return
    }

    const top = scroller.scrollTop
    const wrapped = loopedTop(top)
    if (Math.abs(wrapped - top) < 1) {
      return
    }

    jumpingRef.current = true
    scroller.scrollTop = wrapped
    jumpingRef.current = false
  }

  const snapToRow = (scroller: HTMLElement) => {
    const itemHeight = itemHeightRef.current
    if (!itemHeight) {
      return
    }

    const center = scroller.scrollTop + scroller.clientHeight / 2
    const index = Math.round((center - itemHeight / 2) / itemHeight)
    const snapped = index * itemHeight + itemHeight / 2 - scroller.clientHeight / 2
    const wrapped = loopedTop(snapped)
    if (Math.abs(wrapped - scroller.scrollTop) < 1) {
      return
    }

    jumpingRef.current = true
    scroller.scrollTop = wrapped
    jumpingRef.current = false
  }

  useLayoutEffect(() => {
    if (!open) {
      setPlaced(false)
      return
    }

    const scroller = scrollerRef.current
    const middle = scroller?.querySelector<HTMLElement>(
      `[data-copy='${MIDDLE}'] [data-index='${pageIndex}']`
    )
    if (!scroller || !middle) {
      return
    }

    syncMetrics(scroller)
    const scrollerRect = scroller.getBoundingClientRect()
    const itemRect = middle.getBoundingClientRect()
    scroller.scrollTop +=
      itemRect.top + itemRect.height / 2 - (scrollerRect.top + scrollerRect.height / 2)
    wrapToMiddle(scroller)
    updateActive()
    setPlaced(true)
  }, [open, pageIndex])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!open || !scroller) {
      return
    }

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        return
      }

      if (!copyHeightRef.current) {
        syncMetrics(scroller)
      }

      const height = copyHeightRef.current
      if (!height) {
        return
      }

      event.preventDefault()

      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        return
      }

      const itemHeight = itemHeightRef.current || height
      const delta =
        event.deltaMode === 1
          ? event.deltaY * itemHeight
          : event.deltaMode === 2
            ? event.deltaY * scroller.clientHeight
            : event.deltaY

      // Own the gesture. Native momentum can paint past the last copy
      // before the loop jumps back, which blanks the centered row.
      scroller.style.scrollSnapType = "none"
      jumpingRef.current = true
      scroller.scrollTop = loopedTop(scroller.scrollTop + delta)
      jumpingRef.current = false

      window.clearTimeout(snapTimerRef.current)
      snapTimerRef.current = window.setTimeout(() => {
        if (scrollerRef.current !== scroller) {
          return
        }
        snapToRow(scroller)
        scroller.style.scrollSnapType = ""
        updateActive()
      }, 90)
    }

    const onScrollEnd = () => {
      wrapToMiddle(scroller)
      updateActive()
    }

    let seenWidth = 0
    let seenHeight = 0
    const realign = () => {
      const width = scroller.clientWidth
      const height = scroller.clientHeight
      if (width === seenWidth && height === seenHeight && copyHeightRef.current) {
        return
      }
      seenWidth = width
      seenHeight = height
      copyHeightRef.current = 0
      itemHeightRef.current = 0
      syncMetrics(scroller)
      const target = scroller.querySelector<HTMLElement>(
        `[data-copy='${MIDDLE}'] [data-index='${activeRef.current}']`
      )
      if (!target) {
        return
      }
      const scrollerRect = scroller.getBoundingClientRect()
      const itemRect = target.getBoundingClientRect()
      const delta =
        itemRect.top + itemRect.height / 2 - (scrollerRect.top + scrollerRect.height / 2)
      if (Math.abs(delta) < 1) {
        return
      }
      jumpingRef.current = true
      scroller.scrollTop += delta
      jumpingRef.current = false
      wrapToMiddle(scroller)
      updateActive()
    }

    const observer = new ResizeObserver(realign)
    observer.observe(scroller)
    document.fonts?.ready.then(() => {
      if (scrollerRef.current === scroller) {
        realign()
      }
    })

    scroller.addEventListener("wheel", onWheel, { passive: false })
    scroller.addEventListener("scrollend", onScrollEnd)
    return () => {
      observer.disconnect()
      scroller.removeEventListener("wheel", onWheel)
      scroller.removeEventListener("scrollend", onScrollEnd)
      window.clearTimeout(snapTimerRef.current)
      scroller.style.scrollSnapType = ""
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = 0
      }
    }
  }, [open])

  const onScroll = () => {
    if (jumpingRef.current) {
      return
    }

    const scroller = scrollerRef.current
    const height = copyHeightRef.current
    if (scroller && height) {
      const top = scroller.scrollTop
      const limit = height * (LOOP - 1)
      // Touch and keyboard still use native scrolling. Pull back before the blank end.
      if (top < height || top >= limit) {
        wrapToMiddle(scroller)
      }
    }

    if (frameRef.current) {
      return
    }
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0
      updateActive()
    })
  }

  const mark = (
    <div
      ref={markRef}
      className="absolute left-0 top-1/2 z-30 flex -translate-y-1/2 items-center pl-1 sm:pl-3"
    >
      <button
        type="button"
        className={`home-mark ${open ? "is-open" : ""}`}
        aria-label={open ? "Close menu" : "Menu"}
        aria-expanded={open}
        aria-controls="home-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <img
          src="/media/site/menu-horse.png"
          alt=""
          className="home-mark__photo"
          draggable={false}
        />
      </button>
    </div>
  )

  return (
    <>
      {open && (
        <div
          className={`home-menu absolute inset-0 z-20 bg-black text-white transition-opacity duration-300 ${
            placed ? "opacity-100" : "opacity-0"
          }`}
        >
          <img
            src="/media/site/menu-backdrop.jpg"
            alt=""
            className="home-menu-photo"
            draggable={false}
          />
          <div className="home-menu-veil" aria-hidden="true" />

          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
            <LocalizedClientLink
              href="/"
              className="font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none text-white"
              onClick={() => setOpen(false)}
            >
              BARTEK
            </LocalizedClientLink>
          </div>

          <div
            ref={scrollerRef}
            id="home-menu"
            className="home-menu-scroll"
            onScroll={onScroll}
            tabIndex={0}
            aria-label="Menu"
          >
            {COPIES.map((copy) => (
              <ul key={copy} data-copy={copy} className="m-0 list-none p-0">
                {MENU.map((item, index) => (
                  <li
                    key={`${copy}-${item.href}`}
                    data-index={index}
                    data-copy={copy}
                    className="home-menu-item"
                  >
                    <LocalizedClientLink
                      href={item.href}
                      className="home-menu-link font-display block whitespace-nowrap text-[clamp(2.75rem,7.5vw,6.4rem)] uppercase leading-[0.85]"
                      draggable={false}
                      aria-current={index === pageIndex ? "true" : undefined}
                      tabIndex={copy === MIDDLE ? 0 : -1}
                      onClick={() => setOpen(false)}
                    >
                      {item.label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}

      {mark}
    </>
  )
}

export default SiteMenu

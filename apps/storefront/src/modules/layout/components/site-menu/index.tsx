"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { usePathname } from "next/navigation"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

const MENU = [
  { label: "Shows", href: "/shows" },
  { label: "Merch", href: "/merch" },
  { label: "Music", href: "/music" },
  { label: "Videos", href: "/videos" },
  { label: "Contact", href: "/contact" },
  { label: "Cart", href: "/cart" },
]

const DEFAULT_PAGE_INDEX = Math.max(
  0,
  MENU.findIndex((item) => item.href === "/merch")
)

const LOOP = 11
const MIDDLE = 5
const COPIES = Array.from({ length: LOOP }, (_, copy) => copy)
const WHEEL_GAIN = 0.5
const FOLLOW = 0.075
const FOLLOW_TOUCH = 0.32
const SETTLE_MS = 120
const TAP_SLOP = 8
const TAP_SLOP_TOUCH = 12

const tapSlopFor = (pointerType: string) => {
  return pointerType === "mouse" ? TAP_SLOP : TAP_SLOP_TOUCH
}

const sectionPath = (pathname: string) => {
  if (pathname.includes("/products/") || pathname.endsWith("/products")) {
    return "/merch"
  }

  return pathname
}

const pageIndexFor = (pathname: string) => {
  const path = sectionPath(pathname)
  const index = MENU.findIndex((item) => {
    return (
      path === item.href ||
      path.endsWith(item.href) ||
      path.includes(`${item.href}/`)
    )
  })

  return index >= 0 ? index : DEFAULT_PAGE_INDEX
}

const SiteMenu = () => {
  const pathname = usePathname()
  const pageIndex = useMemo(() => pageIndexFor(pathname), [pathname])
  const [open, setOpen] = useState(false)
  const [placed, setPlaced] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef(pageIndex)
  const frameRef = useRef(0)
  const settleRef = useRef(0)
  const copyHeightRef = useRef(0)
  const itemHeightRef = useRef(0)
  const baseYRef = useRef(0)
  const motionRef = useRef({ current: 0, target: 0 })
  const reduceRef = useRef(false)
  const followRef = useRef(FOLLOW)
  const suppressClickRef = useRef(false)
  const wakeRef = useRef<() => void>(() => {})
  const dragRef = useRef({
    id: -1,
    startX: 0,
    startY: 0,
    lastY: 0,
    moved: 0,
    slop: TAP_SLOP,
    captured: false,
  })
  const markRef = useRef<HTMLDivElement>(null)

  const syncMetrics = (scroller: HTMLElement) => {
    const copy = scroller.querySelector<HTMLElement>("[data-copy='0']")
    const item = scroller.querySelector<HTMLElement>(".home-menu-item")
    const copyHeight = copy?.offsetHeight ?? 0
    const itemHeight = item?.offsetHeight ?? 0
    if (!copyHeight || !itemHeight) {
      return false
    }

    // Step by the real row pitch. offsetHeight rounds, and that drift
    // walks the centered row off the horse after a few ticks.
    const stride = copyHeight / MENU.length
    copyHeightRef.current = copyHeight
    itemHeightRef.current = stride
    baseYRef.current =
      scroller.clientHeight / 2 - (MIDDLE * copyHeight + stride / 2)
    scroller.style.setProperty("--menu-slot", `${itemHeight}px`)
    return true
  }

  const renderedY = (value: number) => {
    const height = copyHeightRef.current
    const base = baseYRef.current
    if (!height) {
      return value
    }

    let delta = value - base
    delta = ((delta % height) + height) % height
    if (delta > height / 2) {
      delta -= height
    }
    return base + delta
  }

  const applyMotion = () => {
    const track = trackRef.current
    if (!track) {
      return
    }

    track.style.transform = `translate3d(0, ${renderedY(motionRef.current.current)}px, 0)`
  }

  const centeredY = (index: number) => {
    return baseYRef.current - index * itemHeightRef.current
  }

  const snapY = (value: number) => {
    const item = itemHeightRef.current
    if (!item) {
      return value
    }

    const index = Math.round((baseYRef.current - value) / item)
    return baseYRef.current - index * item
  }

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

  const updateActive = () => {
    const item = itemHeightRef.current
    if (!item || !copyHeightRef.current) {
      return
    }

    const traveled = baseYRef.current - renderedY(motionRef.current.current)
    let index = Math.round(traveled / item)
    const count = MENU.length
    index = ((index % count) + count) % count
    markCurrent(index)
  }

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

    const mobileQuery = window.matchMedia("(max-width: 899px)")

    const place = () => {
      if (mobileQuery.matches) {
        return
      }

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
    mobileQuery.addEventListener("change", place)
    return () => {
      stage.removeEventListener("scroll", place)
      window.removeEventListener("resize", place)
      mobileQuery.removeEventListener("change", place)
      mark.style.top = ""
    }
  }, [open])

  useLayoutEffect(() => {
    const slot = markRef.current
    if (!slot) {
      return
    }

    const mobileQuery = window.matchMedia("(max-width: 899px)")
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    const viewport = window.visualViewport
    const gapProbe = document.createElement("div")
    gapProbe.setAttribute("aria-hidden", "true")
    gapProbe.style.cssText =
      "position:absolute;visibility:hidden;pointer-events:none;width:0;height:var(--horse-gap, 0px)"
    slot.appendChild(gapProbe)

    let frame = 0
    let pollFrame = 0
    let pollUntil = 0
    let currentTop = 0
    let primed = false
    let lastTime = 0

    const musicStage = () => slot.closest(".music-stage")

    const clearPin = () => {
      slot.classList.remove("is-vv-pinned")
      slot.style.position = ""
      slot.style.top = ""
      slot.style.bottom = ""
      slot.style.left = ""
      slot.style.right = ""
      slot.style.transform = ""
      primed = false
      lastTime = 0
    }

    const targetTop = () => {
      const gap = gapProbe.offsetHeight
      const height = slot.offsetHeight
      if (viewport) {
        return viewport.offsetTop + viewport.height - height - gap
      }

      return window.innerHeight - height - gap
    }

    const paint = (top: number) => {
      const music = musicStage()
      const landscapeMusic =
        Boolean(music) &&
        window.matchMedia(
          "(min-width: 520px) and (max-width: 899px) and (max-height: 520px)"
        ).matches

      slot.classList.add("is-vv-pinned")
      slot.style.position = "fixed"
      slot.style.top = "0px"
      slot.style.bottom = "auto"
      slot.style.right = "auto"
      if (landscapeMusic) {
        slot.style.left = "0.5rem"
        slot.style.transform = `translate3d(0, ${top}px, 0)`
      } else {
        slot.style.left = "50%"
        slot.style.transform = `translate3d(-50%, ${top}px, 0)`
      }
    }

    const tick = (now: number) => {
      frame = 0
      if (!mobileQuery.matches) {
        clearPin()
        return
      }

      const target = targetTop()
      const dt = lastTime ? Math.min(32, now - lastTime) : 16
      lastTime = now

      if (!primed || reduceQuery.matches) {
        currentTop = target
        primed = true
      } else {
        const delta = target - currentTop
        if (Math.abs(delta) <= 0.4) {
          currentTop = target
        } else if (Math.abs(delta) < 8) {
          // Small visual-viewport steps already track the toolbar.
          currentTop = target
        } else {
          // Safari often jumps the layout first and animates the bar
          // afterwards. Ease across those jumps so the horse slides
          // with the chrome instead of snapping ahead of it.
          const alpha = 1 - Math.exp(-dt / 62)
          currentTop += delta * alpha
          frame = requestAnimationFrame(tick)
        }
      }

      paint(currentTop)
    }

    const wake = () => {
      if (!frame) {
        frame = requestAnimationFrame(tick)
      }
    }

    const startPoll = () => {
      pollUntil = performance.now() + 520
      if (pollFrame) {
        return
      }

      const poll = () => {
        wake()
        if (performance.now() < pollUntil) {
          pollFrame = requestAnimationFrame(poll)
          return
        }

        pollFrame = 0
      }

      pollFrame = requestAnimationFrame(poll)
    }

    const onViewport = () => {
      wake()
      startPoll()
    }

    tick(performance.now())
    mobileQuery.addEventListener("change", onViewport)
    reduceQuery.addEventListener("change", wake)
    window.addEventListener("resize", onViewport)
    window.addEventListener("scroll", onViewport, { passive: true })
    window.addEventListener("touchmove", startPoll, { passive: true })
    viewport?.addEventListener("resize", onViewport)
    viewport?.addEventListener("scroll", onViewport)

    return () => {
      mobileQuery.removeEventListener("change", onViewport)
      reduceQuery.removeEventListener("change", wake)
      window.removeEventListener("resize", onViewport)
      window.removeEventListener("scroll", onViewport)
      window.removeEventListener("touchmove", startPoll)
      viewport?.removeEventListener("resize", onViewport)
      viewport?.removeEventListener("scroll", onViewport)
      if (frame) {
        cancelAnimationFrame(frame)
      }
      if (pollFrame) {
        cancelAnimationFrame(pollFrame)
      }
      gapProbe.remove()
      clearPin()
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", open)
    return () => document.documentElement.classList.remove("menu-open")
  }, [open])

  useLayoutEffect(() => {
    if (!open) {
      setPlaced(false)
      return
    }

    const scroller = scrollerRef.current
    if (!scroller || !syncMetrics(scroller)) {
      return
    }

    reduceRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const coarse =
      window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(max-width: 899px)").matches
    followRef.current = coarse ? FOLLOW_TOUCH : FOLLOW
    const y = centeredY(pageIndex)
    const slip = reduceRef.current
      ? 0
      : Math.min(42, itemHeightRef.current * 0.28)
    motionRef.current.target = y
    motionRef.current.current = y + slip
    activeRef.current = -1
    applyMotion()
    updateActive()
    setPlaced(true)
    wakeRef.current()
  }, [open, pageIndex])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!open || !scroller) {
      return
    }

    const motion = motionRef.current

    const tick = () => {
      const follow =
        reduceRef.current || dragRef.current.captured ? 1 : followRef.current
      const delta = motion.target - motion.current
      if (Math.abs(delta) < 0.2) {
        motion.current = motion.target
        applyMotion()
        updateActive()
        frameRef.current = 0
        return
      }

      motion.current += delta * follow
      applyMotion()
      updateActive()
      frameRef.current = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (frameRef.current) {
        return
      }
      frameRef.current = requestAnimationFrame(tick)
    }

    wakeRef.current = wake

    const scheduleSettle = () => {
      window.clearTimeout(settleRef.current)
      settleRef.current = window.setTimeout(() => {
        motion.target = snapY(motion.target)
        wake()
      }, SETTLE_MS)
    }

    const onWheel = (event: WheelEvent) => {
      if (
        event.ctrlKey ||
        (event.target instanceof Element &&
          event.target.closest('[role="dialog"]'))
      ) {
        return
      }

      const item = itemHeightRef.current
      if (!item) {
        return
      }

      event.preventDefault()
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        return
      }

      // Small trackpad ticks accumulate and the row chases them. A mouse
      // notch is one deliberate step, so it glides a whole row instead of
      // falling back to the row it just left.
      if (event.deltaMode === 0 && Math.abs(event.deltaY) < 48) {
        motion.target -= event.deltaY * WHEEL_GAIN
      } else if (event.deltaMode === 0) {
        const steps = Math.max(1, Math.round(Math.abs(event.deltaY) / item))
        motion.target =
          snapY(motion.target) - Math.sign(event.deltaY) * steps * item
      } else if (event.deltaMode === 1) {
        motion.target = snapY(motion.target) - event.deltaY * item
      } else {
        motion.target -= event.deltaY * scroller.clientHeight
      }

      scheduleSettle()
      wake()
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('[role="dialog"]')) {
        return
      }
      if (event.key === "Escape") {
        setOpen(false)
        return
      }

      const item = itemHeightRef.current
      if (!item) {
        return
      }

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
        return
      }

      event.preventDefault()
      window.clearTimeout(settleRef.current)
      const direction = event.key === "ArrowDown" ? -1 : 1
      motion.target = snapY(motion.target) + direction * item
      wake()
    }

    const endDrag = (event: PointerEvent) => {
      const drag = dragRef.current
      if (drag.id !== event.pointerId) {
        return
      }

      if (drag.captured) {
        try {
          scroller.releasePointerCapture(event.pointerId)
        } catch {
          // The pointer may already be gone.
        }
      }
      if (drag.captured || drag.moved > drag.slop) {
        suppressClickRef.current = true
        motion.target = snapY(motion.target)
        drag.id = -1
        drag.captured = false
        wake()
        return
      }
      drag.id = -1
      drag.captured = false
      scheduleSettle()
      wake()
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return
      }

      // A drag does not always produce a click, so a leftover suppress
      // flag would otherwise eat the next tap.
      suppressClickRef.current = false
      dragRef.current = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastY: event.clientY,
        moved: 0,
        slop: tapSlopFor(event.pointerType),
        captured: false,
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current
      if (drag.id !== event.pointerId) {
        return
      }

      const dy = event.clientY - drag.lastY
      drag.lastY = event.clientY
      drag.moved = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY
      )

      // Finger jitter on a tap must stay a tap. Capture and scrolling
      // start only after the gesture is clearly a drag, otherwise the
      // click is retargeted away from the link.
      if (!drag.captured) {
        if (drag.moved < drag.slop) {
          return
        }

        try {
          scroller.setPointerCapture(event.pointerId)
        } catch {
          // Keep scrolling even if this pointer cannot be captured.
        }
        drag.captured = true
        window.clearTimeout(settleRef.current)
        motion.target += event.clientY - drag.startY
        motion.current = motion.target
        applyMotion()
        updateActive()
        return
      }

      window.clearTimeout(settleRef.current)
      motion.target += dy
      // Keep the list under the finger. The chase animation is for wheel ticks.
      motion.current = motion.target
      applyMotion()
      updateActive()
    }

    const onClickCapture = (event: MouseEvent) => {
      if (!suppressClickRef.current) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      suppressClickRef.current = false
    }

    const measure = () => {
      const slip = motion.current - motion.target
      if (!syncMetrics(scroller)) {
        return
      }

      const y = centeredY(activeRef.current)
      motion.target = y
      motion.current = y + slip
      applyMotion()
      updateActive()
      wake()
    }

    let seenWidth = scroller.clientWidth
    let seenHeight = scroller.clientHeight
    const onResize = () => {
      const width = scroller.clientWidth
      const height = scroller.clientHeight
      if (width === seenWidth && height === seenHeight) {
        return
      }
      seenWidth = width
      seenHeight = height
      measure()
    }

    const observer = new ResizeObserver(onResize)
    observer.observe(scroller)
    document.fonts?.ready.then(() => {
      if (scrollerRef.current === scroller) {
        measure()
      }
    })

    wake()
    window.addEventListener("wheel", onWheel, { passive: false, capture: true })
    window.addEventListener("keydown", onKey)
    scroller.addEventListener("pointerdown", onPointerDown)
    scroller.addEventListener("pointermove", onPointerMove)
    scroller.addEventListener("pointerup", endDrag)
    scroller.addEventListener("pointercancel", endDrag)
    scroller.addEventListener("click", onClickCapture, true)

    return () => {
      observer.disconnect()
      window.removeEventListener("wheel", onWheel, true)
      window.removeEventListener("keydown", onKey)
      scroller.removeEventListener("pointerdown", onPointerDown)
      scroller.removeEventListener("pointermove", onPointerMove)
      scroller.removeEventListener("pointerup", endDrag)
      scroller.removeEventListener("pointercancel", endDrag)
      scroller.removeEventListener("click", onClickCapture, true)
      window.clearTimeout(settleRef.current)
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = 0
      }
      wakeRef.current = () => {}
    }
  }, [open])

  const mark = (
    <div
      ref={markRef}
      className="home-mark-slot"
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
          className={`home-menu absolute inset-0 z-20 touch-none bg-black text-white transition-opacity duration-300 ${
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
            tabIndex={0}
            aria-label="Menu"
          >
            <div ref={trackRef} className="home-menu-track">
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
        </div>
      )}

      {mark}
    </>
  )
}

export default SiteMenu

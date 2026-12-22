"use client"

import { SPOTIFY_ARTIST_URL, type Release } from "@lib/content/releases"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
} from "react"

// The wipe has a slanted edge and reaches the top bar last. The wordmark and
// the header tools switch colour once it gets there.
const TOP_LEAD = 0.14
const SETTLE_MS = 180
const TICKER_MIN_ITEMS = 14
const FALLBACK_INK = "#f4f1ea"

type Scene = {
  // Release nearest the middle of the screen. -1 until the first frame, so
  // the first release animates in like the others.
  active: number
  // Release whose colours sit under the top bar.
  top: number
  // Release the scroll came to rest on.
  settled: number
  flipped: boolean
  // Bumped when a release is left, so its player reloads and stops playing.
  plays: number[]
}

type SceneAction =
  | { type: "move"; active: number; top: number }
  | { type: "settle"; index: number }
  | { type: "flip" }

const initScene = (count: number): Scene => ({
  active: -1,
  top: 0,
  settled: 0,
  flipped: false,
  plays: Array.from({ length: count }, () => 0),
})

const sceneReducer = (scene: Scene, action: SceneAction): Scene => {
  if (action.type === "flip") {
    return { ...scene, flipped: !scene.flipped }
  }

  if (action.type === "settle") {
    if (action.index === scene.settled) {
      return scene
    }

    return {
      ...scene,
      settled: action.index,
      plays: scene.plays.map((count, index) =>
        index === scene.settled ? count + 1 : count
      ),
    }
  }

  if (action.active === scene.active && action.top === scene.top) {
    return scene
  }

  return {
    ...scene,
    active: action.active,
    top: action.top,
    flipped: action.active === scene.active ? scene.flipped : false,
  }
}

const vars = (values: Record<string, string | number>) =>
  values as CSSProperties

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

const scrollToRelease = (scroller: HTMLElement, index: number, last: number) => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  scroller.scrollTo({
    top: clamp(index, 0, last) * scroller.clientHeight,
    behavior: calm ? "auto" : "smooth",
  })
}

const TitleFace = ({
  lines,
  className,
}: {
  lines: string[]
  className: string
}) => {
  const longest = Math.max(...lines.map((line) => line.length))
  const starts = lines.map((_, row) =>
    lines.slice(0, row).join("").length
  )

  return (
    <span
      className={className}
      style={vars({ "--len": longest, "--rows": lines.length })}
    >
      {lines.map((line, row) => (
        <span key={line} className="music-title__line" aria-hidden="true">
          {Array.from(line).map((char, column) => (
            <span
              key={column}
              className="music-char"
              style={vars({ "--i": starts[row] + column })}
            >
              {char === " " ? "\u00a0" : char}
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

const Title = ({ release }: { release: Release }) => {
  const split = release.lines.length > 1

  return (
    <h2 className="music-heading">
      <span className="sr-only">{release.title}</span>
      <TitleFace
        lines={release.lines}
        className={split ? "music-title music-title--stack" : "music-title"}
      />
      {split ? (
        <TitleFace
          lines={[release.title]}
          className="music-title music-title--line"
        />
      ) : null}
    </h2>
  )
}

const Ticker = ({ tracks }: { tracks: string[] }) => {
  if (!tracks.length) {
    return null
  }

  const repeats = Math.ceil(TICKER_MIN_ITEMS / tracks.length)
  const items = Array.from({ length: repeats }, () => tracks).flat()

  return (
    <div className="music-ticker" aria-hidden="true">
      <div
        className="music-ticker__track"
        style={vars({ "--items": items.length })}
      >
        {[0, 1].map((copy) => (
          <span key={copy} className="music-ticker__group">
            {items.map((track, index) => (
              <span key={index} className="music-ticker__item">
                {track}
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

const SpotifyMark = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
  </svg>
)

const ReleaseLayer = ({
  release,
  index,
  active,
  flipped,
  nextBase,
  player,
  playerKey,
  onFlip,
}: {
  release: Release
  index: number
  active: boolean
  flipped: boolean
  nextBase: string
  player: boolean
  playerKey: number
  onFlip: () => void
}) => {
  const { palette } = release
  const creditsId = `music-credits-${release.slug}`

  return (
    <section
      className={`music-layer music-layer--${index % 5}`}
      data-active={active ? "" : undefined}
      data-flipped={flipped ? "" : undefined}
      inert={!active}
      aria-label={`${release.title}, ${release.year}`}
      style={vars({
        "--base": palette.base,
        "--glow": palette.glow,
        "--accent": palette.accent,
        "--ink": palette.ink,
        "--next": nextBase,
        "--tracks": Math.max(release.tracks.length, 1),
        zIndex: index,
      })}
    >
      <div className="music-bg" aria-hidden="true">
        <div className="music-wash">
          <span className="music-shape music-shape--a" />
          <span className="music-shape music-shape--b" />
          <span className="music-shape music-shape--c" />
        </div>
        <span className="music-tint" />
      </div>

      <div className="music-body">
        <div className="music-head">
          <Title release={release} />
          <ol className="sr-only" aria-label="Tracklist">
            {release.tracks.map((track) => (
              <li key={track}>{track}</li>
            ))}
          </ol>
        </div>

        <div className="music-sleeve">
          <div className="music-cover">
            <div className="music-cover__card" onClick={onFlip}>
              <img
                className="music-cover__front"
                src={release.cover}
                alt={`${release.title} artwork`}
                draggable={false}
              />
              <div
                id={creditsId}
                className="music-cover__back"
                aria-hidden={!flipped}
              >
                <p className="music-credits__head">Credits</p>
                <dl className="music-credits">
                  {release.credits.map((credit, row) => (
                    <div
                      key={credit.role}
                      className="music-credit"
                      style={vars({ "--i": row })}
                    >
                      <dt>{credit.role}</dt>
                      <dd>{credit.name}</dd>
                    </div>
                  ))}
                </dl>
                <p className="music-credits__foot">
                  {release.title} · {release.year}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="music-flip"
              aria-expanded={flipped}
              aria-controls={creditsId}
              onClick={onFlip}
            >
              {flipped ? "Artwork" : "Credits"}
            </button>
          </div>
        </div>

        <div className="music-play">
          <div
            className="music-player"
            style={vars({ "--tracks": Math.max(release.tracks.length, 1) })}
          >
            {player ? (
              <iframe
                key={playerKey}
                title={`${release.title} player`}
                src={`https://samply.app/embed/${release.samplyId}`}
                frameBorder="0"
                allowtransparency="true"
                allow="autoplay; encrypted-media"
              />
            ) : null}
          </div>
          <div className="music-actions">
            <a
              className="music-follow"
              href={SPOTIFY_ARTIST_URL}
              target="_blank"
              rel="noreferrer"
            >
              <SpotifyMark />
              Follow on Spotify
            </a>
          </div>
        </div>
      </div>

      <Ticker tracks={release.tracks} />
    </section>
  )
}

const MusicStage = ({ releases }: { releases: Release[] }) => {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [scene, dispatch] = useReducer(sceneReducer, releases.length, initScene)
  const last = releases.length - 1
  const topInk = releases[scene.top]?.palette.ink ?? FALLBACK_INK
  const railInk = releases[Math.max(scene.active, 0)]?.palette.ink ?? FALLBACK_INK

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || last < 0) {
      return
    }

    const layers = Array.from(
      scroller.querySelectorAll<HTMLElement>(".music-layer")
    )
    let frame = 0
    let settleTimer = 0
    let seenActive = -1
    let seenTop = -1
    const painted = layers.map(() => ({
      enter: "",
      leave: "",
      live: false,
    }))

    const progressNow = () => {
      const height = scroller.clientHeight
      return height ? clamp(scroller.scrollTop / height, 0, last) : null
    }

    // Scroll position goes straight to CSS. React only hears about it when
    // the release in view changes.
    const paint = () => {
      const progress = progressNow()
      if (progress === null) {
        return null
      }

      // Only the release on screen and the one wiping in change. The rest
      // stay at 0 or 1, so a scroll frame does not restyle every layer.
      layers.forEach((layer, index) => {
        const offset = progress - index
        const enter = clamp(offset + 1, 0, 1)
        const leave = clamp(offset, 0, 1)
        const enterValue =
          enter === 0 || enter === 1 ? String(enter) : enter.toFixed(3)
        const leaveValue =
          leave === 0 || leave === 1 ? String(leave) : leave.toFixed(3)
        const live = enter > 0 && leave < 1
        const previous = painted[index]

        if (previous.enter !== enterValue) {
          previous.enter = enterValue
          layer.style.setProperty("--enter", enterValue)
        }
        if (previous.leave !== leaveValue) {
          previous.leave = leaveValue
          layer.style.setProperty("--leave", leaveValue)
        }
        if (previous.live !== live) {
          previous.live = live
          layer.toggleAttribute("data-live", live)
        }
      })

      return progress
    }

    const sync = () => {
      frame = 0
      const progress = paint()
      if (progress === null) {
        return
      }

      const active = Math.round(progress)
      const top = Math.min(Math.floor(progress + TOP_LEAD), last)
      if (active !== seenActive || top !== seenTop) {
        seenActive = active
        seenTop = top
        dispatch({ type: "move", active, top })
      }
    }

    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(sync)
      }
    }

    const onScroll = () => {
      schedule()
      window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(() => {
        const progress = progressNow()
        if (progress !== null) {
          dispatch({ type: "settle", index: Math.round(progress) })
        }
      }, SETTLE_MS)
    }

    paint()
    scroller.setAttribute("data-ready", "")
    // Let the resting state paint once, so the first release has something
    // to animate in from.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(sync)
    })

    const observer = new ResizeObserver(schedule)
    observer.observe(scroller)
    scroller.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", onScroll)
      window.clearTimeout(settleTimer)
      cancelAnimationFrame(frame)
    }
  }, [last])

  const goTo = (index: number) => {
    const scroller = scrollerRef.current
    if (scroller) {
      scrollToRelease(scroller, index, last)
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        document.documentElement.classList.contains("menu-open")
      ) {
        return
      }

      const scroller = scrollerRef.current
      if (!scroller || !scroller.clientHeight) {
        return
      }

      const target = event.target
      const onControl =
        target instanceof HTMLElement &&
        target.closest("a, button, input, select, textarea") !== null
      const here = Math.round(scroller.scrollTop / scroller.clientHeight)
      let next: number | null = null

      if (event.key === "ArrowDown" || event.key === "PageDown") {
        next = here + 1
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        next = here - 1
      } else if (event.key === " " && !onControl) {
        next = here + (event.shiftKey ? -1 : 1)
      } else if (event.key === "Home" && !onControl) {
        next = 0
      } else if (event.key === "End" && !onControl) {
        next = last
      }

      if (next === null) {
        return
      }

      event.preventDefault()
      scrollToRelease(scroller, next, last)
    }

    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [last])

  if (!releases.length) {
    return null
  }

  return (
    <div
      className="music-stage"
      style={vars({ "--top-ink": topInk, "--rail-ink": railInk })}
    >
      {/* Account and Cart live in the layout, outside this tree. */}
      <style>{`:root { --music-ink: ${topInk}; }`}</style>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <h1 className="m-0 leading-none">
          <LocalizedClientLink
            href="/"
            className="music-wordmark font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none"
          >
            BARTEK
          </LocalizedClientLink>
        </h1>
      </div>

      <div
        ref={scrollerRef}
        className="music-scroll"
        style={vars({ "--count": releases.length })}
      >
        <div className="music-track">
          {releases.map((release, index) => (
            <div
              key={release.slug}
              className="music-stop"
              style={vars({ "--index": index })}
            />
          ))}
          <div className="music-view">
            {releases.map((release, index) => {
              const active = index === scene.active

              return (
                <ReleaseLayer
                  key={release.slug}
                  release={release}
                  index={index}
                  active={active}
                  flipped={active && scene.flipped}
                  nextBase={
                    releases[Math.min(index + 1, last)].palette.base
                  }
                  player={index === scene.settled}
                  playerKey={scene.plays[index] ?? 0}
                  onFlip={() => dispatch({ type: "flip" })}
                />
              )
            })}
          </div>
        </div>
      </div>

      <nav className="music-rail" aria-label="Releases">
        {releases.map((release, index) => (
          <button
            key={release.slug}
            type="button"
            className="music-rail__stop"
            aria-label={`${release.title}, ${release.year}`}
            aria-current={index === scene.active ? "true" : undefined}
            onClick={() => goTo(index)}
          >
            <span className="music-rail__year">{release.year}</span>
          </button>
        ))}
      </nav>

      <SiteMenu />
    </div>
  )
}

export default MusicStage

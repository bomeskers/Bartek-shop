"use client"

import { pushDataLayer } from "@lib/analytics/data-layer"
import { type Video } from "@lib/content/bartek"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react"

const SETTLE_MS = 180

type Scene = {
  // Video nearest the middle of the screen. -1 until the first frame, so
  // the first title animates in like the others.
  active: number
  // Video the scroll came to rest on. Only that one mounts a player.
  settled: number
  // Bumped when a video is left, so its player reloads and stops playing.
  plays: number[]
}

type SceneAction =
  | { type: "move"; active: number }
  | { type: "settle"; index: number }

const initScene = (count: number): Scene => ({
  active: -1,
  settled: 0,
  plays: Array.from({ length: count }, () => 0),
})

const sceneReducer = (scene: Scene, action: SceneAction): Scene => {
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

  if (action.active === scene.active) {
    return scene
  }

  return { ...scene, active: action.active }
}

const vars = (values: Record<string, string | number>) =>
  values as CSSProperties

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

const scrollToVideo = (scroller: HTMLElement, index: number, last: number) => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  scroller.scrollTo({
    top: clamp(index, 0, last) * scroller.clientHeight,
    behavior: calm ? "auto" : "smooth",
  })
}

const railLabel = (video: Video, videos: Video[]) => {
  const shared = videos.some(
    (other) => other.id !== video.id && other.title === video.title
  )

  return shared && video.kind !== "Official"
    ? `${video.title} ${video.kind}`
    : video.title
}

const posterSrc = (id: string, size: "max" | "hq") =>
  `https://i.ytimg.com/vi/${id}/${size === "max" ? "maxresdefault" : "hqdefault"}.jpg`

const Poster = ({ id, className }: { id: string; className: string }) => {
  const [src, setSrc] = useState(() => posterSrc(id, "max"))
  const fellBack = useRef(false)

  const fallback = () => {
    if (fellBack.current) {
      return
    }

    fellBack.current = true
    setSrc(posterSrc(id, "hq"))
  }

  return (
    <img
      className={className}
      src={src}
      alt=""
      draggable={false}
      onError={fallback}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth <= 120) {
          fallback()
        }
      }}
    />
  )
}

const YOUTUBE_ORIGIN = "https://www.youtube-nocookie.com"
const PLAYER_FALLBACK_MS = 2500

type PlayerEvent = {
  event?: string
  info?: number | { playerState?: number }
}

const readPlayerEvent = (data: unknown) => {
  if (typeof data === "string") {
    try {
      return JSON.parse(data) as PlayerEvent
    } catch {
      return null
    }
  }

  if (data && typeof data === "object" && "event" in data) {
    return data as PlayerEvent
  }

  return null
}

const Player = ({
  id,
  title,
  kind,
}: {
  id: string
  title: string
  kind: string
}) => {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  // The player mounts only after the scroll settles, which is already in the browser.
  const pageOrigin = typeof window === "undefined" ? "" : window.location.origin

  useEffect(() => {
    if (!pageOrigin) {
      return
    }

    let frame = 0
    let playing = false
    const reveal = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setReady(true))
    }

    const listen = () => {
      frameRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        YOUTUBE_ORIGIN
      )
    }

    const trackPlay = (state: number | undefined) => {
      if (state === 1 && !playing) {
        playing = true
        pushDataLayer({
          event: "video_play",
          video_id: id,
          video_title: title,
          video_kind: kind,
        })
      }
      if (state !== 1 && state !== 3) {
        playing = false
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== YOUTUBE_ORIGIN ||
        event.source !== frameRef.current?.contentWindow
      ) {
        return
      }

      const payload = readPlayerEvent(event.data)
      if (
        payload?.event === "onReady" ||
        payload?.event === "initialDelivery" ||
        payload?.event === "alreadyInitialized"
      ) {
        reveal()
      }
      if (payload?.event === "onStateChange" && typeof payload.info === "number") {
        trackPlay(payload.info)
      }
      if (
        payload?.event === "infoDelivery" &&
        payload.info &&
        typeof payload.info === "object"
      ) {
        trackPlay(payload.info.playerState)
      }
    }

    window.addEventListener("message", onMessage)
    listen()
    const handshake = window.setInterval(listen, 1000)
    const fallback = window.setTimeout(reveal, PLAYER_FALLBACK_MS)

    return () => {
      window.removeEventListener("message", onMessage)
      window.clearInterval(handshake)
      window.clearTimeout(fallback)
      cancelAnimationFrame(frame)
    }
  }, [pageOrigin, id, title, kind])

  const listen = () => {
    frameRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      YOUTUBE_ORIGIN
    )
  }

  if (!pageOrigin) {
    return null
  }

  return (
    <iframe
      ref={frameRef}
      className="video-frame__player"
      data-ready={ready ? "" : undefined}
      title={`${title} player`}
      src={`${YOUTUBE_ORIGIN}/embed/${id}?rel=0&enablejsapi=1&origin=${encodeURIComponent(pageOrigin)}`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      onLoad={listen}
    />
  )
}

const Title = ({ video }: { video: Video }) => {
  const longest = Math.max(...video.lines.map((line) => line.length))

  return (
    <h2
      className="video-title"
      style={vars({ "--len": longest, "--rows": video.lines.length })}
    >
      {video.lines.map((line, row) => (
        <span key={`${line}-${row}`} className="video-title__line">
          {line}
        </span>
      ))}
    </h2>
  )
}

const VideoLayer = ({
  video,
  index,
  active,
  player,
  playerKey,
}: {
  video: Video
  index: number
  active: boolean
  player: boolean
  playerKey: number
}) => {
  return (
    <section
      className="video-layer"
      data-active={active ? "" : undefined}
      inert={!active}
      aria-label={`${video.title}, ${video.kind}`}
      style={vars({ zIndex: index })}
    >
      <div className="video-bg" aria-hidden="true">
        <Poster id={video.id} className="video-bg__image" />
        <span className="video-veil" />
      </div>

      <div className="video-body">
        <div className="video-head">
          <p className="video-kind">{video.kind}</p>
          <Title video={video} />
        </div>

        <div className="video-frame-wrap">
          <div className="video-frame">
            <Poster id={video.id} className="video-frame__still" />
            {player ? (
              <Player
                key={playerKey}
                id={video.id}
                title={video.title}
                kind={video.kind}
              />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

const VideoStage = ({ videos }: { videos: Video[] }) => {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [scene, dispatch] = useReducer(sceneReducer, videos.length, initScene)
  const last = videos.length - 1
  const viewed = useRef<string>("")

  useEffect(() => {
    const video = videos[scene.settled]
    if (!video || viewed.current === video.id) {
      return
    }

    viewed.current = video.id
    pushDataLayer({
      event: "video_view",
      video_id: video.id,
      video_title: video.title,
      video_kind: video.kind,
    })
  }, [scene.settled, videos])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || last < 0) {
      return
    }

    const layers = Array.from(
      scroller.querySelectorAll<HTMLElement>(".video-layer")
    )
    let frame = 0
    let settleTimer = 0
    let seenActive = -1

    const progressNow = () => {
      const height = scroller.clientHeight
      return height ? clamp(scroller.scrollTop / height, 0, last) : null
    }

    // Scroll position goes straight to CSS. React only hears about it when
    // the video in view changes.
    const paint = () => {
      const progress = progressNow()
      if (progress === null) {
        return null
      }

      layers.forEach((layer, index) => {
        const offset = progress - index
        const enter = clamp(offset + 1, 0, 1)
        const leave = clamp(offset, 0, 1)
        layer.style.setProperty("--enter", enter.toFixed(4))
        layer.style.setProperty("--leave", leave.toFixed(4))
        layer.toggleAttribute("data-live", enter > 0 && leave < 1)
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
      if (active !== seenActive) {
        seenActive = active
        dispatch({ type: "move", active })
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
    // Let the resting state paint once, so the first video has something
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
      scrollToVideo(scroller, index, last)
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
      scrollToVideo(scroller, next, last)
    }

    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [last])

  if (!videos.length) {
    return null
  }

  return (
    <div className="video-stage">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <h1 className="m-0 leading-none">
          <LocalizedClientLink
            href="/"
            className="video-wordmark font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none"
          >
            BARTEK
          </LocalizedClientLink>
        </h1>
      </div>

      <div
        ref={scrollerRef}
        className="video-scroll"
        style={vars({ "--count": videos.length })}
      >
        <div className="video-track">
          {videos.map((video, index) => (
            <div
              key={video.id}
              className="video-stop"
              style={vars({ "--index": index })}
            />
          ))}
          <div className="video-view">
            {videos.map((video, index) => {
              const active = index === scene.active

              return (
                <VideoLayer
                  key={video.id}
                  video={video}
                  index={index}
                  active={active}
                  player={active && index === scene.settled}
                  playerKey={scene.plays[index] ?? 0}
                />
              )
            })}
          </div>
        </div>
      </div>

      <nav className="video-rail" aria-label="Videos">
        {videos.map((video, index) => (
          <button
            key={video.id}
            type="button"
            className="video-rail__stop"
            aria-label={`${video.title}, ${video.kind}`}
            aria-current={index === scene.active ? "true" : undefined}
            onClick={() => goTo(index)}
          >
            <span className="video-rail__label">{railLabel(video, videos)}</span>
          </button>
        ))}
      </nav>

      <SiteMenu />
    </div>
  )
}

export default VideoStage

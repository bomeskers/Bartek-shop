"use client"

import { pushDataLayer } from "@lib/analytics/data-layer"
import type { Release } from "@lib/content/releases"
import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
  useState,
} from "react"

const trackMusic = (
  event: "music_play" | "music_pause" | "music_complete",
  release: Release,
  index: number
) => {
  const track = release.tracks[index]
  pushDataLayer({
    event,
    release_slug: release.slug,
    release_title: release.title,
    track_title: track?.title,
    track_index: index,
  })
}

type Selection = { release: Release; index: number }
type Playback = "loading" | "playing" | "paused" | "error"

type Player = {
  audio: RefObject<HTMLAudioElement | null>
  current: Selection | null
  status: Playback
  toggle: (release: Release, index: number) => void
  seek: (time: number) => void
  stop: () => void
  resume: () => void
}

const homepageVideoPresent = () =>
  typeof document !== "undefined" && document.querySelector("video") !== null

const PlayerContext = createContext<Player | null>(null)

export function usePlayer() {
  const player = useContext(PlayerContext)
  if (!player) throw new Error("Music controls require PlayerProvider")
  return player
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null)
  const wantPlay = useRef(false)
  const [current, setCurrent] = useState<Selection | null>(null)
  const [status, setStatus] = useState<Playback>("paused")

  function resume() {
    const element = audio.current
    if (
      !wantPlay.current ||
      !element ||
      !element.paused ||
      element.ended ||
      element.error ||
      !element.getAttribute("src")
    ) {
      return
    }

    void element.play().catch((error: DOMException) => {
      if (
        error.name !== "AbortError" &&
        wantPlay.current &&
        element.paused &&
        !element.error
      ) {
        setStatus("paused")
      }
    })
  }

  function play(release: Release, index: number) {
    const element = audio.current
    const track = release.tracks[index]
    if (!element || !track?.available) return

    if (element.getAttribute("src") !== track.src || element.error) {
      element.src = track.src
    }
    wantPlay.current = true
    setCurrent({ release, index })
    setStatus("loading")
    trackMusic("music_play", release, index)
    // Start in the click handler so mobile browsers retain user activation.
    element.play().catch((error: DOMException) => {
      // Switching tracks or pausing can interrupt a pending play request.
      if (
        error.name !== "AbortError" &&
        element.getAttribute("src") === track.src
      ) {
        setStatus("error")
      }
    })
  }

  function toggle(release: Release, index: number) {
    const element = audio.current
    if (
      element &&
      !element.paused &&
      current?.release.slug === release.slug &&
      current.index === index
    ) {
      wantPlay.current = false
      element.pause()
      trackMusic("music_pause", release, index)
    } else {
      play(release, index)
    }
  }

  function seek(time: number) {
    if (audio.current) audio.current.currentTime = time
  }

  function stop() {
    const element = audio.current
    wantPlay.current = false
    if (element) {
      element.pause()
      element.removeAttribute("src")
      element.load()
    }
    setCurrent(null)
    setStatus("paused")
  }

  function advance() {
    if (!current || !audio.current?.ended) return
    const { release, index } = current
    trackMusic("music_complete", release, index)
    const next = release.tracks.findIndex(
      (track, i) => i > index && track.available
    )
    if (next !== -1) play(release, next)
    else {
      wantPlay.current = false
      setStatus("paused")
    }
  }

  return (
    <PlayerContext.Provider
      value={{ audio, current, status, toggle, seek, stop, resume }}
    >
      <audio
        ref={audio}
        preload="none"
        onPlaying={({ currentTarget }) => {
          if (!currentTarget.paused) setStatus("playing")
        }}
        onWaiting={({ currentTarget }) => {
          if (!currentTarget.paused) setStatus("loading")
        }}
        onPause={({ currentTarget }) => {
          if (!currentTarget.paused || currentTarget.error) return
          // The homepage loop can interrupt playback when it starts. Keep
          // going unless the listener paused or stopped the track.
          if (
            wantPlay.current &&
            !currentTarget.ended &&
            currentTarget.getAttribute("src") &&
            homepageVideoPresent()
          ) {
            resume()
            return
          }
          setStatus("paused")
        }}
        onError={({ currentTarget }) => {
          if (currentTarget.error) setStatus("error")
        }}
        onEnded={advance}
      />
      {children}
    </PlayerContext.Provider>
  )
}

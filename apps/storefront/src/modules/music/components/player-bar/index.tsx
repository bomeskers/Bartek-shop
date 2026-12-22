"use client"

import X from "@modules/common/icons/x"
import { PlayIcon } from "@modules/music/components/track-list"
import { usePlayer } from "@modules/music/player-context"
import dynamic from "next/dynamic"
import Image from "next/image"
import { useEffect, useState } from "react"

const TrackDialog = dynamic(() => import("./track-dialog"))

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(
    Math.floor(seconds % 60)
  ).padStart(2, "0")}`
}

// Keep frequent time updates local to the seek control.
function Progress() {
  const { audio, seek } = usePlayer()
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const element = audio.current
    if (!element) return

    const sync = () => {
      setDuration(Number.isFinite(element.duration) ? element.duration : 0)
      setPosition(element.currentTime)
    }
    sync()
    element.addEventListener("durationchange", sync)
    element.addEventListener("timeupdate", sync)
    return () => {
      element.removeEventListener("durationchange", sync)
      element.removeEventListener("timeupdate", sync)
    }
  }, [audio])

  return (
    <div className="player-progress">
      <span>{formatTime(position)}</span>
      <input
        type="range"
        aria-label="Seek"
        aria-valuetext={`${formatTime(position)} of ${formatTime(duration)}`}
        min={0}
        max={duration}
        step="0.1"
        value={position}
        disabled={!duration}
        onChange={(event) => {
          const time = event.currentTarget.valueAsNumber
          seek(time)
          setPosition(time)
        }}
      />
      <span>{duration ? formatTime(duration) : "–:––"}</span>
    </div>
  )
}

function SkipIcon({ previous = false }: { previous?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        transform={previous ? "translate(24 0) scale(-1 1)" : undefined}
        d="M4 4v16l13-8zm13 0h3v16h-3z"
      />
    </svg>
  )
}

export default function PlayerBar() {
  const { current, status, toggle, stop } = usePlayer()
  const [open, setOpen] = useState(false)
  if (!current) return null

  const { release, index } = current
  const track = release.tracks[index]
  const previous = release.tracks
    .slice(0, index)
    .findLastIndex((item) => item.available)
  const next = release.tracks.findIndex(
    (item, i) => i > index && item.available
  )
  const loading = status === "loading"
  const active = loading || status === "playing"
  const failed = status === "error"

  return (
    <aside
      aria-label="Music player"
      className="player-bar"
      onKeyDown={(event) => {
        if (event.key !== "Escape") event.stopPropagation()
      }}
      onWheel={(event) => event.stopPropagation()}
    >
      <div className="player-bar__inner">
        <button
          type="button"
          className="player-bar__track"
          aria-label={`Show tracklist for ${release.title}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Image src={release.cover} alt="" width={46} height={46} />
          <span className="player-bar__label" aria-live="polite">
            <strong>{track.title}</strong>
            <span>
              {loading
                ? "Loading…"
                : failed
                ? "Playback failed"
                : release.title}
            </span>
          </span>
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M1 3h2v2H1zm5 0h13v2H6zM1 9h2v2H1zm5 0h13v2H6zM1 15h2v2H1zm5 0h13v2H6z" />
          </svg>
        </button>
        <div className="player-bar__controls">
          <button
            type="button"
            aria-label="Previous track"
            disabled={previous < 0}
            onClick={() => toggle(release, previous)}
          >
            <SkipIcon previous />
          </button>
          <button
            type="button"
            className="player-bar__play"
            aria-label={failed ? "Retry playback" : active ? "Pause" : "Play"}
            aria-busy={loading}
            onClick={() => toggle(release, index)}
          >
            {failed ? "Retry" : <PlayIcon active={active} />}
          </button>
          <button
            type="button"
            aria-label="Next track"
            disabled={next < 0}
            onClick={() => toggle(release, next)}
          >
            <SkipIcon />
          </button>
        </div>
        <Progress key={track.src} />
        <button type="button" aria-label="Stop and close player" onClick={stop}>
          <X size={24} />
        </button>
      </div>
      {open && <TrackDialog release={release} close={() => setOpen(false)} />}
    </aside>
  )
}

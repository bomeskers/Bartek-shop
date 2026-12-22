import type { Release } from "@lib/content/releases"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Modal from "@modules/common/components/modal"
import TrackList, { PlayIcon } from "@modules/music/components/track-list"
import { usePlayer } from "@modules/music/player-context"
import Image from "next/image"
import { useEffect, useState } from "react"

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(
    Math.floor(seconds % 60)
  ).padStart(2, "0")}`
}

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
      width="20"
      height="20"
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

function Transport({ release, index }: { release: Release; index: number }) {
  const { status, toggle } = usePlayer()
  const previous = release.tracks
    .slice(0, index)
    .findLastIndex((track) => track.available)
  const next = release.tracks.findIndex(
    (track, i) => i > index && track.available
  )
  const active = status === "playing" || status === "loading"
  const failed = status === "error"

  return (
    <div className="player-transport">
      <Progress />
      <div className="player-transport__buttons">
        <button
          type="button"
          aria-label="Previous track"
          disabled={previous < 0}
          onClick={() => toggle(release, previous)}
        >
          <SkipIcon previous />
        </button>
        <button
          className="player-toggle"
          type="button"
          aria-label={failed ? "Retry playback" : active ? "Pause" : "Play"}
          aria-busy={status === "loading"}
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
    </div>
  )
}

export default function TrackDialog({
  release,
  alternative,
  close,
}: {
  release: Release
  alternative: Release | null
  close: () => void
}) {
  const { current, status, toggle, stop } = usePlayer()
  const track = current && release.tracks[current.index]
  const fallback = alternative?.tracks.findIndex((item) => item.available) ?? -1

  return (
    <Modal isOpen close={close} size="small">
      <Modal.Title>
        <div className="player-title">
          <Image src={release.cover} alt="" width={76} height={76} />
          <div>
            <h2 className="site-modal__heading">
              {track?.title ?? release.title}
            </h2>
            <p aria-live="polite">
              {!current
                ? "Audio unavailable"
                : status === "error"
                ? "Playback failed"
                : status === "loading"
                ? "Loading…"
                : release.title}
            </p>
          </div>
        </div>
      </Modal.Title>
      {current ? (
        <>
          <Transport release={release} index={current.index} />
          <TrackList release={release} />
        </>
      ) : alternative && fallback !== -1 ? (
        <button
          type="button"
          className="player-alternative"
          onClick={() => toggle(alternative, fallback)}
        >
          <PlayIcon active={false} />
          Play {alternative.tracks[fallback].title}
        </button>
      ) : null}
      <div className="player-footer">
        <LocalizedClientLink href="/music" onClick={close}>
          All music <span aria-hidden="true">→</span>
        </LocalizedClientLink>
        {current && (
          <button
            type="button"
            onClick={() => {
              close()
              stop()
            }}
          >
            Stop
          </button>
        )}
      </div>
    </Modal>
  )
}

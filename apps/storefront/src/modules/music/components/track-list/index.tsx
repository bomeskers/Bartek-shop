"use client"

import type { Release } from "@lib/content/releases"
import { usePlayer } from "@modules/music/player-context"

export function PlayIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={active ? "M5 4h5v16H5zm9 0h5v16h-5z" : "M6 3v18l15-9z"} />
    </svg>
  )
}

export default function TrackList({
  release,
  onSelect,
}: {
  release: Release
  onSelect?: () => void
}) {
  const { current, status, toggle } = usePlayer()
  const hasAudio = release.tracks.some((track) => track.available)

  return (
    <div className="release-tracks">
      <div className="release-tracks__meta">
        <span>
          {release.kind} · {release.year}
        </span>
        {!hasAudio && <span>Audio unavailable</span>}
      </div>
      <ol aria-label={`${release.title} tracklist`}>
        {release.tracks.map((track, index) => {
          const selected =
            current?.release.slug === release.slug && current.index === index
          const active =
            selected && (status === "playing" || status === "loading")
          const action =
            selected && status === "error" ? "Retry" : active ? "Pause" : "Play"
          return (
            <li key={track.src}>
              <button
                type="button"
                disabled={!track.available}
                aria-current={selected ? "true" : undefined}
                aria-label={
                  track.available
                    ? `${action} ${track.title}`
                    : `${track.title} unavailable`
                }
                onClick={() => {
                  toggle(release, index)
                  onSelect?.()
                }}
              >
                <span className="release-tracks__number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {track.title}
                {track.available ? (
                  <span className="release-tracks__play">
                    <PlayIcon active={active} />
                  </span>
                ) : hasAudio ? (
                  <span className="release-tracks__missing">Unavailable</span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

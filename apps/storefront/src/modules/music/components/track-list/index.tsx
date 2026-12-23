"use client"

import type { Release } from "@lib/content/releases"
import TrackedLink from "@modules/analytics/components/tracked-link"
import { usePlayer } from "@modules/music/player-context"

const SPOTIFY_ARTIST_URL =
  "https://open.spotify.com/artist/5S9u01JZUSkc6uB8EpUbMf"

const SpotifyMark = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
  </svg>
)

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

export default function TrackList({ release }: { release: Release }) {
  const { current, status, toggle } = usePlayer()
  const hasAudio = release.tracks.some((track) => track.available)

  return (
    <div className="release-tracks">
      <div className="release-tracks__meta">
        <span>
          {release.kind} · {release.year}
        </span>
        <TrackedLink
          className="music-follow"
          href={SPOTIFY_ARTIST_URL}
          target="_blank"
          rel="noreferrer"
          eventName="outbound_click"
          eventParams={{ link_type: "spotify" }}
        >
          <SpotifyMark />
          Follow on Spotify
        </TrackedLink>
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
                onClick={() => toggle(release, index)}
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

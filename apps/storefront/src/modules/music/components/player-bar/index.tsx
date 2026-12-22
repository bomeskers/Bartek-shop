"use client"

import type { Release } from "@lib/content/releases"
import { PlayIcon } from "@modules/music/components/track-list"
import { usePlayer } from "@modules/music/player-context"
import dynamic from "next/dynamic"
import Image from "next/image"
import { useState } from "react"

const TrackDialog = dynamic(() => import("./track-dialog"))

export default function PlayerControls({
  initial,
  alternative,
}: {
  initial: Release
  alternative: Release | null
}) {
  const { current, status, toggle } = usePlayer()
  const [open, setOpen] = useState(false)
  const { release, index } = current ?? { release: initial, index: 0 }
  const track = release.tracks[index]
  const loading = status === "loading"
  const active = loading || status === "playing"
  const action = status === "error" ? "Retry" : active ? "Pause" : "Play"
  const label = `${action} ${track.title}`

  return (
    <aside
      aria-label="Music player"
      className="player-tools"
      onKeyDown={(event) => {
        if (event.key !== "Escape") event.stopPropagation()
      }}
      onWheel={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="player-toggle"
        aria-label={label}
        title={label}
        aria-busy={loading}
        onClick={() =>
          track.available ? toggle(release, index) : setOpen(true)
        }
      >
        <PlayIcon active={active} />
      </button>
      {current && (
        <button
          type="button"
          className="player-tools__cover"
          aria-label={`Open music player: ${track.title}`}
          title={`Open music player: ${track.title}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Image src={release.cover} alt="" width={30} height={30} />
        </button>
      )}
      <span
        role="status"
        className={status === "error" ? "player-error" : "sr-only"}
      >
        {status === "error"
          ? "Playback failed"
          : loading
          ? `Loading ${track.title}`
          : ""}
      </span>
      {open && (
        <TrackDialog
          release={release}
          alternative={alternative}
          close={() => setOpen(false)}
        />
      )}
    </aside>
  )
}

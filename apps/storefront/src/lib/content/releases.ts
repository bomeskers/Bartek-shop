import "server-only"

import { access } from "node:fs/promises"
import { join } from "node:path"

export type ReleaseCredit = { role: string; name: string }

type ReleaseInfo = {
  slug: string
  title: string
  // The title as it breaks on screen. One entry per line.
  lines: string[]
  year: number
  kind: "Single" | "EP" | "Album"
  tracks: string[]
  spotifyUrl: string
  // Older archive files have their own names instead of numbered paths.
  audioFiles?: string[]
  cover: string
  palette: { base: string; glow: string; accent: string; ink: string }
  credits: ReleaseCredit[]
}

export type Track = { title: string; src: string; available: boolean }
export type Release = Omit<ReleaseInfo, "tracks" | "audioFiles"> & {
  tracks: Track[]
}

async function withAudio({
  tracks,
  audioFiles,
  ...info
}: ReleaseInfo): Promise<Release> {
  const audio = await Promise.all(
    tracks.map(async (title, index) => {
      const number = String(index + 1).padStart(2, "0")
      const file = audioFiles?.[index] ?? `${info.slug}/${number}.mp3`
      const src = `/media/audio/${file}`
      // Check local paths only. Never fetch the tracks or read their contents.
      const available = await access(join(process.cwd(), "public", src)).then(
        () => true,
        () => false
      )
      return { title, src, available }
    })
  )
  return { ...info, tracks: audio }
}

export const getReleases = () => Promise.all(RELEASES.map(withAudio))

export function getRelease(slug: string) {
  const release = RELEASES.find((item) => item.slug === slug)
  return release ? withAudio(release) : null
}

const RELEASES: ReleaseInfo[] = [
  {
    slug: "open-eyes",
    title: "Open Eyes",
    lines: ["Open Eyes"],
    year: 2026,
    kind: "Single",
    tracks: ["Open Eyes"],
    spotifyUrl: "https://open.spotify.com/album/6UihWkeI8fCewIRI4mYNrr",
    cover: "/media/music/open-eyes.jpg",
    palette: {
      base: "#f4c9dc",
      glow: "#dcb872",
      accent: "#232a52",
      ink: "#111219",
    },
    credits: [
      { role: "Written by", name: "BARTEK" },
      { role: "Produced by", name: "Emiel de Nennie" },
      { role: "Recorded at", name: "Studio Diepwest, Waarderpolder" },
      { role: "Mixed by", name: "Emiel de Nennie" },
      { role: "Mastered by", name: "Maurits Nijhuis" },
      { role: "Cover photography by", name: "Mette Krah" },
      { role: "Artwork by", name: "Tara Wilts & David Bos" },
    ],
  },
  {
    slug: "summertime-in-the-sun",
    title: "Summertime + in the Sun",
    lines: ["Summertime", "+ in the Sun"],
    year: 2018,
    kind: "Single",
    tracks: ["Summertime", "In the Sun"],
    spotifyUrl: "https://open.spotify.com/album/5SINBZbNixjWcAQD5icG6S",
    audioFiles: ["summertime.mp3", "in-the-sun.mp3"],
    cover: "/media/music/summertime-in-the-sun.jpg",
    palette: {
      base: "#93c5e8",
      glow: "#f6f0dc",
      accent: "#9c4a30",
      ink: "#14243c",
    },
    credits: [
      { role: "Written by", name: "BARTEK" },
      { role: "Produced by", name: "Matthijs Kievit" },
      { role: "Recorded at", name: "Agaath Studios, Born" },
      { role: "Mixed by", name: "Matthijs Kievit" },
      { role: "Mastered by", name: "Pieter Kloos" },
      { role: "Artwork by", name: "BARTEK" },
    ],
  },
  {
    slug: "bartek",
    title: "BARTEK",
    lines: ["BARTEK"],
    year: 2017,
    kind: "Album",
    tracks: [
      "Holland",
      "22",
      "Nothing",
      "Someday",
      "Heavy",
      "Numb",
      "The Slime",
      "Stupid",
      "Sunken Eyes",
    ],
    spotifyUrl: "https://open.spotify.com/album/2CsvRHLZxMhgfsG4PaygdF",
    cover: "/media/music/bartek.jpg",
    palette: {
      base: "#101010",
      glow: "#3d3d3d",
      accent: "#6b6b6b",
      ink: "#f3f3f3",
    },
    credits: [
      { role: "Written by", name: "BARTEK" },
      { role: "Produced by", name: "Matthijs Kievit & Sam Jones" },
      { role: "Recorded at", name: "Studio Joneski, Houten" },
      { role: "Mixed by", name: "Matthijs Kievit" },
      { role: "Mastered by", name: "Pieter Kloos" },
      { role: "Photography by", name: "Maarten Kamp" },
    ],
  },
  {
    slug: "beach",
    title: "Beach",
    lines: ["Beach"],
    year: 2016,
    kind: "EP",
    tracks: ["Beach", "Fever", "Snowman", "Waste"],
    spotifyUrl: "https://open.spotify.com/album/5zhQks7WSnuI4jZpQnhDKu",
    cover: "/media/music/beach.jpg",
    palette: {
      base: "#f8f8f5",
      glow: "#deded9",
      accent: "#0a0a0a",
      ink: "#0a0a0a",
    },
    credits: [
      { role: "Written by", name: "BARTEK" },
      { role: "Produced by", name: "Matthijs Kievit" },
      { role: "Recorded at", name: "Studio Joneski, Houten" },
      { role: "Mixed by", name: "Matthijs Kievit" },
      { role: "Mastered by", name: "Pieter Kloos" },
      { role: "Artwork by", name: "Merel Woudwijk" },
    ],
  },
  {
    slug: "ep",
    title: "EP",
    lines: ["EP"],
    year: 2013,
    kind: "EP",
    tracks: ["P.A.I.P.", "Jaded", "Jezebel", "Wreck", "Disaster"],
    spotifyUrl: "https://open.spotify.com/album/7lujaHyR1JVdErZE2XG9bv",
    cover: "/media/music/ep.jpg",
    palette: {
      base: "#5f6a22",
      glow: "#2f97a8",
      accent: "#b8372b",
      ink: "#f6d9b2",
    },
    credits: [
      { role: "Written by", name: "BARTEK" },
      { role: "Produced by", name: "BARTEK" },
      { role: "Recorded at", name: "Agaath Studios, Born" },
      { role: "Mixed by", name: "BARTEK" },
      { role: "Mastered on tape by", name: "BARTEK" },
      { role: "Artwork by", name: "Polish guy and his wife" },
    ],
  },
]

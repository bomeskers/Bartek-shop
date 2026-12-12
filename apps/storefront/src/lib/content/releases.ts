export type ReleaseCredit = { role: string; name: string }

export type Release = {
  slug: string
  title: string
  // The title as it breaks on screen. One entry per line.
  lines: string[]
  year: number
  kind: "Single" | "EP" | "Album"
  tracks: string[]
  spotifyUrl: string
  // Id from the Samply share link: samply.app/p/<samplyId>
  samplyId: string
  cover: string
  // Picked from the artwork. Samply paints the player in `accent` and sets
  // white text on it, so keep `accent` dark enough to read white on.
  palette: { base: string; glow: string; accent: string; ink: string }
  credits: ReleaseCredit[]
}

export const SPOTIFY_ARTIST_URL =
  "https://open.spotify.com/artist/5S9u01JZUSkc6uB8EpUbMf"

// Placeholder. Replace per release once the real credits are in.
const PLACEHOLDER_CREDITS: ReleaseCredit[] = [
  { role: "Written by", name: "Lorem Ipsum" },
  { role: "Performed by", name: "Dolor Sit Amet" },
  { role: "Produced by", name: "Consectetur Adipiscing" },
  { role: "Recorded at", name: "Studio Elit Sed" },
  { role: "Mixed by", name: "Tempor Incididunt" },
  { role: "Mastered by", name: "Labore et Dolore" },
  { role: "Artwork", name: "Magna Aliqua" },
]

export const RELEASES: Release[] = [
  {
    slug: "open-eyes",
    title: "Open Eyes",
    lines: ["Open Eyes"],
    year: 2026,
    kind: "Single",
    tracks: ["Open Eyes"],
    spotifyUrl: "https://open.spotify.com/album/6UihWkeI8fCewIRI4mYNrr",
    samplyId: "rNbVKzvKoVtyQxH1aKNg",
    cover: "/media/music/open-eyes.jpg",
    palette: {
      base: "#f4c9dc",
      glow: "#dcb872",
      accent: "#232a52",
      ink: "#111219",
    },
    credits: PLACEHOLDER_CREDITS,
  },
  {
    slug: "summertime-in-the-sun",
    title: "Summertime + in the Sun",
    lines: ["Summertime", "+ in the Sun"],
    year: 2018,
    kind: "Single",
    tracks: ["Summertime", "In the Sun"],
    spotifyUrl: "https://open.spotify.com/album/5SINBZbNixjWcAQD5icG6S",
    samplyId: "0gQA0R1R52fEShQt7Gza",
    cover: "/media/music/summertime-in-the-sun.jpg",
    palette: {
      base: "#93c5e8",
      glow: "#f6f0dc",
      accent: "#9c4a30",
      ink: "#14243c",
    },
    credits: PLACEHOLDER_CREDITS,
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
    samplyId: "IXkfQuQrUzuyIa9bY28y",
    cover: "/media/music/bartek.jpg",
    palette: {
      base: "#101010",
      glow: "#3d3d3d",
      accent: "#6b6b6b",
      ink: "#f3f3f3",
    },
    credits: PLACEHOLDER_CREDITS,
  },
  {
    slug: "beach",
    title: "Beach",
    lines: ["Beach"],
    year: 2016,
    kind: "EP",
    tracks: ["Beach", "Fever", "Snowman", "Waste"],
    spotifyUrl: "https://open.spotify.com/album/5zhQks7WSnuI4jZpQnhDKu",
    samplyId: "PpsGwFf4KBgFGBGLUxHJ",
    cover: "/media/music/beach.jpg",
    palette: {
      base: "#f8f8f5",
      glow: "#deded9",
      accent: "#0a0a0a",
      ink: "#0a0a0a",
    },
    credits: PLACEHOLDER_CREDITS,
  },
  {
    slug: "ep",
    title: "EP",
    lines: ["EP"],
    year: 2013,
    kind: "EP",
    tracks: ["P.A.I.P.", "Jaded", "Jezebel", "Wreck", "Disaster"],
    spotifyUrl: "https://open.spotify.com/album/7lujaHyR1JVdErZE2XG9bv",
    samplyId: "cAXBxhA0cqQmAVwydvxN",
    cover: "/media/music/ep.jpg",
    palette: {
      base: "#5f6a22",
      glow: "#2f97a8",
      accent: "#b8372b",
      ink: "#f6d9b2",
    },
    credits: PLACEHOLDER_CREDITS,
  },
]

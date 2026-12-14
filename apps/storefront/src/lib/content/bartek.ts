export const NAV = [
  { label: "Home", href: "/" },
  { label: "Music", href: "/music" },
  { label: "Videos", href: "/videos" },
  { label: "Shows", href: "/shows" },
  { label: "Merch", href: "/merch" },
  { label: "Contact", href: "/contact" },
]

export const SOCIALS = [
  { label: "Instagram", href: "https://www.instagram.com/bartekholland" },
  { label: "Facebook", href: "https://www.facebook.com/bartekholland" },
  { label: "Bandcamp", href: "https://bartekholland.bandcamp.com" },
  { label: "Spotify", href: "https://open.spotify.com/artist/5S9u01JZUSkc6uB8EpUbMf" },
]

export type VideoKind = "Official" | "Live" | "Session"

export type Video = {
  id: string
  title: string
  // The title as it breaks on screen. One entry per line.
  lines: string[]
  kind: VideoKind
}

export const VIDEOS: Video[] = [
  {
    id: "yOAOto79niI",
    title: "Sunken Eyes",
    lines: ["Sunken Eyes"],
    kind: "Official",
  },
  {
    id: "rBpZvH5yNAg",
    title: "22",
    lines: ["22"],
    kind: "Official",
  },
  {
    id: "j_afsBOdISI",
    title: "22",
    lines: ["22"],
    kind: "Live",
  },
  {
    id: "P7JGWwLQhlU",
    title: "Beach",
    lines: ["Beach"],
    kind: "Official",
  },
  {
    id: "nDlt_PEYofs",
    title: "3voor12",
    lines: ["3voor12"],
    kind: "Session",
  },
  {
    id: "oQtaK4XbeRs",
    title: "Nothing",
    lines: ["Nothing"],
    kind: "Live",
  },
]

export const ARCHIVES: Record<
  string,
  { title: string; paragraphs: string[]; audio?: { title: string; src: string }[] }
> = {
  summertime: {
    title: "Summertime",
    paragraphs: [
      "Recorded @ Born, maart 2017.",
      "Mixed @ Wisseloord door Matthijs Kievit.",
      "Mastered @ Amsterdam Mastering door Darius van Helfteren.",
      "Master versie: 2.",
    ],
    audio: [
      {
        title: "In the Sun",
        src: "/media/audio/in-the-sun.mp3",
      },
      {
        title: "Summertime",
        src: "/media/audio/summertime.mp3",
      },
    ],
  },
  party: {
    title: "1 year",
    paragraphs: [
      "BARTEK – BARTEK 1 year. Debut vinyl 12\" and the Paradiso Vinyl Club special.",
    ],
  },
  "pre-order": {
    title: "Pre-order",
    paragraphs: [
      "Sunken Eyes was available to pick up at Paradiso on 20 September.",
      "Side A: Sunken Eyes.",
    ],
  },
  "world-record": {
    title: "World record crowd surfing",
    paragraphs: [
      "World record crowd surfing at the Afsluitdijk.",
    ],
  },
  newsletter: {
    title: "Newsletter",
    paragraphs: [
      "The mailing list lived on Mailchimp. Bookings and other mail go to bartekholland@gmail.com.",
    ],
  },
}

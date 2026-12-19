import { SHOW_MEDIA } from "@lib/content/shows"

const ARTIST_ID = process.env.BANDSINTOWN_ARTIST_ID || "873796"

export type Show = {
  id: string
  datetime: string
  title: string | null
  venueName: string
  city: string
  country: string
  lineup: string[]
  ticketUrl: string | null
  eventUrl: string
  image: string | null
  collage: string[]
}

type BandsintownOffer = {
  type?: string
  url?: string
}

type BandsintownEvent = {
  id?: string | number
  url?: string
  datetime?: string
  title?: string
  venue?: {
    name?: string
    city?: string
    country?: string
  }
  lineup?: unknown
  offers?: BandsintownOffer[]
}

const empty = { upcoming: [] as Show[], past: [] as Show[] }

export async function listShows(): Promise<{
  upcoming: Show[]
  past: Show[]
}> {
  const appId = process.env.BANDSINTOWN_APP_ID
  if (!appId) {
    return empty
  }

  const artistId = ARTIST_ID.replace(/^id_/, "")
  const url = new URL(
    `https://rest.bandsintown.com/artists/id_${encodeURIComponent(artistId)}/events`
  )
  url.searchParams.set("app_id", appId)
  url.searchParams.set("date", "all")

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    })
    if (!response.ok) {
      return empty
    }

    const data: unknown = await response.json()
    if (!Array.isArray(data)) {
      return empty
    }

    return splitShows(data.flatMap(toShow))
  } catch {
    return empty
  }
}

function splitShows(shows: Show[]) {
  const now = Date.now()
  const dated = shows
    .map((show) => ({ show, time: Date.parse(show.datetime) }))
    .filter((entry) => !Number.isNaN(entry.time))

  const upcoming = dated
    .filter((entry) => entry.time >= now)
    .sort((a, b) => a.time - b.time)
    .map((entry) => entry.show)

  const past = dated
    .filter((entry) => entry.time < now)
    .sort((a, b) => b.time - a.time)
    .map((entry) => entry.show)

  return { upcoming, past }
}

function toShow(value: unknown): Show[] {
  if (!value || typeof value !== "object") {
    return []
  }

  const event = value as BandsintownEvent
  const id = event.id == null ? "" : String(event.id)
  const datetime = event.datetime ?? ""
  if (!id || !datetime || Number.isNaN(Date.parse(datetime))) {
    return []
  }

  const venueName = event.venue?.name?.trim() ?? ""
  const title = event.title?.trim() ?? ""
  const sameAsVenue = title.toLowerCase() === venueName.toLowerCase()
  const media = SHOW_MEDIA[id]

  return [
    {
      id,
      datetime,
      title: title && !sameAsVenue ? title : null,
      venueName,
      city: event.venue?.city?.trim() ?? "",
      country: event.venue?.country?.trim() ?? "",
      lineup: lineupOf(event.lineup),
      ticketUrl: withoutAppId(ticketUrl(event.offers)),
      eventUrl: withoutAppId(event.url) ?? "",
      image: media?.image ?? null,
      collage: media?.collage ?? [],
    },
  ]
}

function lineupOf(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.flatMap((item) => {
    if (typeof item !== "string") {
      return []
    }
    const name = item.trim()
    return name ? [name] : []
  })
}

function withoutAppId(value: string | null | undefined) {
  if (!value) {
    return null
  }

  try {
    const url = new URL(value)
    url.searchParams.delete("app_id")
    return url.toString()
  } catch {
    return value
  }
}

function ticketUrl(offers: BandsintownOffer[] | undefined) {
  const withUrl = (offers ?? []).filter((offer) => offer.url)
  const tickets = withUrl.find((offer) =>
    (offer.type ?? "").toLowerCase().includes("ticket")
  )
  return (tickets ?? withUrl[0])?.url ?? null
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

export function showDateParts(datetime: string) {
  const [datePart, timePart = ""] = datetime.split("T")
  const [year, month, day] = datePart.split("-").map(Number)
  const [hour = "00", minute = "00"] = timePart.split(":")
  if (!year || !month || !day || !MONTHS[month - 1]) {
    return { day: "", month: datetime, time: "" }
  }

  const hasTime = !(hour === "00" && minute.startsWith("00"))

  return {
    day: String(day).padStart(2, "0"),
    month: `${MONTHS[month - 1]} ’${String(year).slice(-2)}`,
    time: hasTime ? `${hour.padStart(2, "0")}:${minute.slice(0, 2)}` : "",
  }
}

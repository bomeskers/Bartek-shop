import { showDateParts, type Show } from "@lib/data/shows"
import TrackedLink from "@modules/analytics/components/tracked-link"
import { type CSSProperties } from "react"

const rowVars = (index: number) => ({ "--i": index }) as CSSProperties

export default function ShowsStage({
  upcoming,
  past,
}: {
  upcoming: Show[]
  past: Show[]
}) {
  return (
    <div className="shows-page">
      <h1>Shows</h1>
      <section>
        <p className="shows-kicker">Upcoming</p>
        {upcoming.length ? (
          <ul className="shows-list">
            {upcoming.map((show, index) => (
              <UpcomingShow key={show.id} show={show} index={index} />
            ))}
          </ul>
        ) : (
          <p className="shows-meta">No upcoming shows.</p>
        )}
      </section>
      {past.length ? (
        <section>
          <p className="shows-kicker">Past</p>
          <ul className="shows-list">
            {past.map((show, index) => (
              <PastShow key={show.id} show={show} index={index} />
            ))}
          </ul>
        </section>
      ) : null}
      <p className="shows-note">
        <TrackedLink
          href="https://www.instagram.com/bartekholland"
          target="_blank"
          rel="noreferrer"
          eventName="outbound_click"
          eventParams={{ link_type: "instagram" }}
        >
          Instagram
        </TrackedLink>
        {" · "}
        <TrackedLink
          href="https://www.facebook.com/bartekholland"
          target="_blank"
          rel="noreferrer"
          eventName="outbound_click"
          eventParams={{ link_type: "facebook" }}
        >
          Facebook
        </TrackedLink>
      </p>
    </div>
  )
}

function UpcomingShow({ show, index }: { show: Show; index: number }) {
  return (
    <li
      className={show.image ? "shows-row shows-row--photo" : "shows-row"}
      style={rowVars(index)}
    >
      <ShowStamp show={show} />
      {show.image ? <VenuePhoto show={show} src={show.image} /> : null}
      <ShowCopy show={show} />
    </li>
  )
}

function PastShow({ show, index }: { show: Show; index: number }) {
  const frames = show.collage
  const count = Math.min(frames.length, 3)

  return (
    <li className="shows-row shows-past" style={rowVars(index)}>
      <ShowStamp show={show} />
      {frames.length ? (
        <div className={`shows-collage shows-collage--${count || 1}`}>
          {frames.map((src, index) => (
            <VenuePhoto key={src} show={show} src={src} index={index} />
          ))}
        </div>
      ) : null}
      <ShowCopy show={show} quiet={frames.length > 0} />
    </li>
  )
}

function ShowStamp({ show }: { show: Show }) {
  const parts = showDateParts(show.datetime)

  return (
    <time className="shows-date" dateTime={show.datetime}>
      {parts.day ? <span className="shows-date__day">{parts.day}</span> : null}
      <span className="shows-date__month">{parts.month}</span>
      {parts.time ? <span className="shows-date__time">{parts.time}</span> : null}
    </time>
  )
}

function ShowCopy({ show, quiet }: { show: Show; quiet?: boolean }) {
  const name = show.title || show.venueName || "Show"
  const venue =
    show.venueName && show.venueName.toLowerCase() !== name.toLowerCase()
      ? show.venueName
      : null
  const place = [show.city, show.country].filter(Boolean).join(", ")
  const href = show.ticketUrl || show.eventUrl
  const lines = [venue, place].filter((line): line is string => Boolean(line))

  return (
    <div className={show.lineup.length ? "shows-copy shows-copy--band" : "shows-copy"}>
      <p className={quiet ? "shows-name shows-name--caption" : "shows-name"}>
        {name}
      </p>
      {lines.length || href ? (
        <p className="shows-meta">
          {lines.map((line) => (
            <span key={line} className="shows-meta__line">
              {line}
            </span>
          ))}
          {href ? (
            <TrackedLink
              href={href}
              target="_blank"
              rel="noreferrer"
              eventName="ticket_click"
              eventParams={{
                show_id: show.id,
                show_city: show.city,
                show_venue: show.venueName,
                link_type: show.ticketUrl ? "tickets" : "details",
              }}
            >
              {show.ticketUrl ? "Tickets" : "Details"}
            </TrackedLink>
          ) : null}
        </p>
      ) : null}
      {show.lineup.length ? (
        <p className="shows-lineup">{show.lineup.join(" · ")}</p>
      ) : null}
    </div>
  )
}

function VenuePhoto({
  show,
  src,
  index,
}: {
  show: Show
  src: string
  index?: number
}) {
  const name = show.title || show.venueName || "Show"
  const alt =
    index == null ? `${name} venue` : `${name} photo ${index + 1}`

  return (
    <figure className="shows-photo">
      <img src={src} alt={alt} />
    </figure>
  )
}

import { formatShowDate, type Show } from "@lib/data/shows"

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
            {upcoming.map((show) => (
              <UpcomingShow key={show.id} show={show} />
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
            {past.map((show) => (
              <PastShow key={show.id} show={show} />
            ))}
          </ul>
        </section>
      ) : null}
      <p className="shows-note">
        <a href="https://www.instagram.com/bartekholland" target="_blank" rel="noreferrer">
          Instagram
        </a>
        {" · "}
        <a href="https://www.facebook.com/bartekholland" target="_blank" rel="noreferrer">
          Facebook
        </a>
      </p>
    </div>
  )
}

function UpcomingShow({ show }: { show: Show }) {
  return (
    <li className={show.image ? "shows-row shows-row--photo" : "shows-row"}>
      {show.image ? <VenuePhoto show={show} src={show.image} /> : null}
      <ShowCopy show={show} />
    </li>
  )
}

function PastShow({ show }: { show: Show }) {
  const frames = show.collage
  const count = Math.min(frames.length, 3)

  return (
    <li className="shows-row shows-past">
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

function ShowCopy({ show, quiet }: { show: Show; quiet?: boolean }) {
  const name = show.title || show.venueName || "Show"
  const venue =
    show.venueName && show.venueName.toLowerCase() !== name.toLowerCase()
      ? show.venueName
      : null
  const place = [show.city, show.country].filter(Boolean).join(", ")
  const href = show.ticketUrl || show.eventUrl

  return (
    <div className="shows-copy">
      <p className={quiet ? "shows-name shows-name--caption" : "shows-name"}>
        {name}
      </p>
      <p className="shows-meta">
        {formatShowDate(show.datetime)}
        {venue ? (
          <>
            <br />
            {venue}
          </>
        ) : null}
        {place ? (
          <>
            <br />
            {place}
          </>
        ) : null}
        {href ? (
          <>
            <br />
            <a href={href} target="_blank" rel="noreferrer">
              {show.ticketUrl ? "Tickets" : "Details"}
            </a>
          </>
        ) : null}
      </p>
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

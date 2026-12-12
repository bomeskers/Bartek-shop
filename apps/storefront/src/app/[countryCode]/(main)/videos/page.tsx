import { Metadata } from "next"

import { VIDEOS } from "@lib/content/bartek"
import BandPage from "@modules/band/band-page"

export const metadata: Metadata = {
  title: "Videos",
  description: "BARTEK videos.",
}

export default function VideosPage() {
  return (
    <BandPage title="Videos">
      <ul className="grid gap-8">
        {VIDEOS.map((video) => (
          <li key={video.id}>
            <div className="relative aspect-video w-full max-w-3xl">
              <iframe
                title={video.title}
                src={`https://www.youtube.com/embed/${video.id}`}
                className="absolute inset-0 h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </li>
        ))}
      </ul>
    </BandPage>
  )
}

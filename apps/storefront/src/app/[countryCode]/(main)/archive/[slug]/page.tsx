import { Metadata } from "next"
import { notFound } from "next/navigation"

import { ARCHIVES } from "@lib/content/bartek"
import BandPage from "@modules/band/band-page"

// The commerce layout reads the cart cookie, so these pages cannot be static.
export const dynamic = "force-dynamic"

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await props.params
  const page = ARCHIVES[slug]
  return { title: page?.title ?? "Archive" }
}

export default async function ArchivePage(props: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await props.params
  const page = ARCHIVES[slug]
  if (!page) {
    notFound()
  }

  return (
    <BandPage title={page.title}>
      {page.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {page.audio?.map((track) => (
        <div key={track.src}>
          <h2 className="font-display mb-2 text-lg uppercase">
            {track.title}
          </h2>
          <audio controls preload="none" src={track.src} className="w-full max-w-xl" />
        </div>
      ))}
    </BandPage>
  )
}

import { Metadata } from "next"
import { notFound } from "next/navigation"

import { ARCHIVES } from "@lib/content/bartek"
import { getRelease } from "@lib/content/releases"
import BandPage from "@modules/band/band-page"
import TrackList from "@modules/music/components/track-list"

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
  const release = page.releaseSlug ? await getRelease(page.releaseSlug) : null

  return (
    <BandPage title={page.title}>
      {page.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {release && <TrackList release={release} />}
    </BandPage>
  )
}

import { Metadata } from "next"

import { getReleases } from "@lib/content/releases"
import MusicStage from "@modules/music/components/music-stage"

export const metadata: Metadata = {
  title: "Music",
  description:
    "BARTEK releases: Open Eyes, Summertime + in the Sun, BARTEK, Beach and EP.",
}

export default async function MusicPage() {
  const releases = await getReleases()
  return <MusicStage releases={releases} />
}

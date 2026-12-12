import { Metadata } from "next"

import { listShows } from "@lib/data/shows"
import CommerceShell from "@modules/layout/components/commerce-shell"
import ShowsStage from "@modules/shows/components/shows-stage"

export const metadata: Metadata = {
  title: "Shows",
  description: "BARTEK shows and bookings.",
}

export const revalidate = 3600

export default async function ShowsPage() {
  const { upcoming, past } = await listShows()

  return (
    <CommerceShell>
      <ShowsStage upcoming={upcoming} past={past} />
    </CommerceShell>
  )
}

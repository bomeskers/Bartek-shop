import { Metadata } from "next"

import HomeStage from "@modules/home/components/home-stage"
import { listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/product-structured-data"
import { getSiteOrigin, STORE_NAME } from "@lib/util/site"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const origin = await getSiteOrigin()

  return {
    title: "BARTEK | Fuzzrock from Amsterdam",
    description:
      "Website for Amsterdam garage/noise rock band BARTEK. Music, shows, videos and merch.",
    alternates: {
      canonical: origin,
    },
  }
}

export default async function Home() {
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const returnPolicies = buildRegionsReturnPolicies(regions)

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "MusicGroup",
      name: STORE_NAME,
      url: origin,
      genre: "Fuzzrock",
      ...(returnPolicies.length
        ? { hasMerchantReturnPolicy: returnPolicies }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: origin,
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <HomeStage />
    </>
  )
}

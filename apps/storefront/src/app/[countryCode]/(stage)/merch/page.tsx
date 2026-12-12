import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getProductPrice } from "@lib/util/get-product-price"
import MerchStage, { MerchCard } from "@modules/merch/components/merch-stage"

export const metadata: Metadata = {
  title: "Merch",
  description: "BARTEK vinyl, shirts and other merch.",
}

export default async function MerchPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  const {
    response: { products },
  } = await listProducts({
    countryCode,
    queryParams: { limit: 100 },
  })

  const cards: MerchCard[] = products.flatMap((product) => {
    if (!product.id || !product.handle || !product.title) {
      return []
    }

    const { cheapestPrice } = getProductPrice({ product })

    return [
      {
        id: product.id,
        title: product.title,
        handle: product.handle,
        price: cheapestPrice?.calculated_price ?? null,
        image: product.thumbnail || product.images?.[0]?.url || null,
      },
    ]
  })

  return <MerchStage products={cards} />
}

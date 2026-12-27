import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getDefaultRegion } from "@lib/data/regions"
import { getProductPrice } from "@lib/util/get-product-price"
import { getProductSlides } from "@lib/util/product-images"
import { DEFAULT_COUNTRY_CODE } from "@lib/util/site"
import MerchStage, { MerchCard } from "@modules/merch/components/merch-stage"

export const revalidate = 60

export const metadata: Metadata = {
  title: "Merch",
  description: "BARTEK vinyl, shirts and other merch.",
}

export default async function MerchPage() {
  const region = await getDefaultRegion()

  if (!region) {
    notFound()
  }

  const {
    response: { products },
  } = await listProducts({
    countryCode: DEFAULT_COUNTRY_CODE,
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
        subtitle: product.subtitle?.trim() || null,
        handle: product.handle,
        price: cheapestPrice?.calculated_price ?? null,
        priceNumber: cheapestPrice?.calculated_price_number ?? null,
        currencyCode: cheapestPrice?.currency_code ?? region.currency_code,
        images: getProductSlides(product),
      },
    ]
  })

  return <MerchStage products={cards} />
}

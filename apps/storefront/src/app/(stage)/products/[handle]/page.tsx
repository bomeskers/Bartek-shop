import { Metadata, Viewport } from "next"
import { notFound } from "next/navigation"
import { listProducts } from "@lib/data/products"
import { getDefaultRegion } from "@lib/data/regions"
import ProductTemplate from "@modules/products/templates"
import { HttpTypes } from "@medusajs/types"
import { getCalculatedAmountWithTax } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import {
  buildProductStructuredData,
  getPricedVariants,
  toJsonLd,
} from "@lib/util/product-structured-data"
import { DEFAULT_COUNTRY_CODE, getSiteOrigin, STORE_NAME } from "@lib/util/site"

type Props = {
  params: Promise<{ handle: string }>
}

export const dynamic = "force-static"
export const revalidate = 60

export const viewport: Viewport = {
  colorScheme: "only light",
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { handle } = await props.params
  const region = await getDefaultRegion()

  if (!region) {
    notFound()
  }

  const product = await listProducts({
    countryCode: DEFAULT_COUNTRY_CODE,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!product) {
    notFound()
  }

  const origin = await getSiteOrigin()
  const path = `/products/${product.handle}`
  const productUrl = `${origin}${path}`
  const productName = [product.title?.trim(), product.subtitle?.trim()]
    .filter(Boolean)
    .join(" ")
  const description = product.description || productName

  return {
    title: `${productName} | ${STORE_NAME}`,
    description,
    alternates: {
      canonical: productUrl,
      types: { "text/markdown": `${productUrl}.md` },
    },
    openGraph: {
      title: `${productName} | ${STORE_NAME}`,
      description,
      url: productUrl,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
  }
}

const ProductMetaTags = ({
  product,
  region,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}) => {
  const variants = getPricedVariants(product)
  const cheapest = variants.reduce<HttpTypes.StoreProductVariant | undefined>(
    (min, v) =>
      !min ||
      getCalculatedAmountWithTax(v.calculated_price)! <
        getCalculatedAmountWithTax(min.calculated_price)!
        ? v
        : min,
    undefined
  )
  const currency = region.currency_code.toUpperCase()
  const amount = getCalculatedAmountWithTax(
    cheapest?.calculated_price
  )?.toFixed(2)

  return (
    <>
      <meta property="og:type" content="product" />
      {amount && (
        <>
          <meta property="product:price:amount" content={amount} />
          <meta property="product:price:currency" content={currency} />
          <meta property="og:price:amount" content={amount} />
          <meta property="og:price:currency" content={currency} />
        </>
      )}
      <meta
        property="product:availability"
        content={variants.some(isVariantInStock) ? "in stock" : "out of stock"}
      />
    </>
  )
}

export default async function ProductPage(props: Props) {
  const { handle } = await props.params
  const region = await getDefaultRegion()

  if (!region) {
    notFound()
  }

  const pricedProduct = await listProducts({
    countryCode: DEFAULT_COUNTRY_CODE,
    queryParams: { handle },
  }).then(({ response }) => response.products[0])

  if (!pricedProduct) {
    notFound()
  }

  const origin = await getSiteOrigin()
  const structuredData = buildProductStructuredData({
    product: pricedProduct,
    region,
    countryCode: DEFAULT_COUNTRY_CODE,
    productUrl: `${origin}/products/${pricedProduct.handle}`,
  })

  return (
    <>
      <ProductMetaTags product={pricedProduct} region={region} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <ProductTemplate product={pricedProduct} region={region} />
    </>
  )
}

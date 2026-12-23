import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SiteMenu from "@modules/layout/components/site-menu"
import ViewItem from "@modules/analytics/components/view-item"
import ProductActions from "@modules/products/components/product-actions"
import ProductPhoto from "@modules/products/components/product-photo"
import { notFound } from "next/navigation"
import { Suspense } from "react"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
}

const ProductTemplate = ({ product, region }: ProductTemplateProps) => {
  if (!product || !product.id) {
    return notFound()
  }

  return (
    <div className="product-page relative h-full w-full overflow-hidden bg-black text-[#f4f1ea]">
      <ViewItem product={product} region={region} />
      <div className="product-wordmark-bar pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[13vh] min-h-20 items-center justify-center">
        <LocalizedClientLink
          href="/"
          className="font-wordmark pointer-events-auto whitespace-nowrap text-[clamp(1.7rem,3.2vw,2.75rem)] uppercase leading-none text-white"
        >
          BARTEK
        </LocalizedClientLink>
      </div>
      <div className="product-stage" data-testid="product-container">
        <Suspense fallback={<div className="product-photo" />}>
          <ProductPhoto product={product} />
        </Suspense>
        <div className="product-details">
          <div className="product-details__heading">
            <h1 className="product-details__title" data-testid="product-title">
              {product.title}
            </h1>
            {product.subtitle?.trim() ? (
              <p
                className="product-details__subtitle"
                data-testid="product-subtitle"
              >
                {product.subtitle}
              </p>
            ) : null}
          </div>
          <ProductActions product={product} region={region}>
            {product.description ? (
              <p
                className="product-details__description"
                data-testid="product-description"
              >
                {product.description}
              </p>
            ) : null}
          </ProductActions>
        </div>
      </div>
      <SiteMenu />
    </div>
  )
}

export default ProductTemplate

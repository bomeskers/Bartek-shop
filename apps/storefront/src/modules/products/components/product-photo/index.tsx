"use client"

import { getProductSlides } from "@lib/util/product-images"
import { HttpTypes } from "@medusajs/types"
import ProductImageSlider from "@modules/products/components/product-image-slider"
import { useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

const getImagesForVariant = (
  product: HttpTypes.StoreProduct,
  selectedVariantId?: string
) => {
  if (!selectedVariantId || !product.variants) {
    return product.images
  }

  const variant = product.variants.find((item) => item.id === selectedVariantId)
  if (!variant?.images?.length) {
    return product.images
  }

  const imageIds = new Set(variant.images.map((image) => image.id))
  return product.images?.filter((image) => imageIds.has(image.id)) ?? null
}

const ProductPhoto = ({ product }: { product: HttpTypes.StoreProduct }) => {
  const searchParams = useSearchParams()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const variantId = mounted ? searchParams.get("v_id") ?? undefined : undefined
  const images = useMemo(() => {
    const variantImages = getImagesForVariant(product, variantId)
    return getProductSlides(product, variantImages)
  }, [product, variantId])

  return (
    <div className="product-photo">
      <ProductImageSlider
        images={images}
        alt={product.title ?? ""}
        enableSwipe
      />
    </div>
  )
}

export default ProductPhoto

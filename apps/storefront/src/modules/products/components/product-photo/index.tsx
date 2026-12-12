"use client"

import { HttpTypes } from "@medusajs/types"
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
  const src = useMemo(() => {
    const images = getImagesForVariant(product, variantId) ?? []
    return images[0]?.url || product.thumbnail || null
  }, [product, variantId])

  return (
    <div className="product-photo">
      {src ? (
        <img src={src} alt={product.title ?? ""} draggable={false} />
      ) : null}
    </div>
  )
}

export default ProductPhoto

import { HttpTypes } from "@medusajs/types"

export type ProductSlide = {
  id: string
  url: string
}

export const getProductSlides = (
  product: Pick<HttpTypes.StoreProduct, "images" | "thumbnail">,
  images: HttpTypes.StoreProductImage[] | null | undefined = product.images
): ProductSlide[] => {
  const slides = [...(images ?? [])]
    .filter((image) => Boolean(image.url))
    .sort((a, b) => a.rank - b.rank)
    .map((image) => ({ id: image.id, url: image.url }))

  const seen = new Set<string>()
  const unique = slides.filter((slide) => {
    if (seen.has(slide.url)) {
      return false
    }

    seen.add(slide.url)
    return true
  })

  if (!unique.length && product.thumbnail) {
    return [{ id: "thumbnail", url: product.thumbnail }]
  }

  return unique
}

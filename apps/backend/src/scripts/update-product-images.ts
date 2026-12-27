/**
 * Point catalog products at the durable storefront media files.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/update-product-images.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

const PRODUCT_IMAGES: Record<string, string[]> = {
  "bartek-sunken-eyes-summertime-7-vinyl": ["sunken-eyes.jpg"],
  "bartek-t-shirt-copy": ["tshirt-white.png", "tshirt-white-2.png"],
  "bartek-t-shirt": ["tshirt-black.png", "tshirt-black-2.png"],
  "bartek-lighter": ["lighter.png"],
  "bartek-bartek-12-vinyl": ["vinyl-12.jpg"],
  "beach-ep-cassette": ["cassette-1.jpg", "cassette-2.jpg", "cassette-3.jpg"],
}

const storefrontBase = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")

export default async function updateProductImages({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const base = storefrontBase()

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "images.url"],
  })

  const updates = products.flatMap((product) => {
    const filenames = product.handle ? PRODUCT_IMAGES[product.handle] : undefined
    if (!product.id || !filenames?.length) {
      return []
    }

    const images = filenames.map((filename) => ({
      url: `${base}/media/products/${filename}`,
    }))
    const thumbnail = images[0]?.url ?? null
    const currentUrls = (product.images ?? []).map((image) => image.url)
    const sameImages =
      currentUrls.length === images.length &&
      currentUrls.every((url, index) => url === images[index]?.url)

    if (sameImages && product.thumbnail === thumbnail) {
      return []
    }

    return [
      {
        id: product.id,
        thumbnail,
        images,
      },
    ]
  })

  if (!updates.length) {
    logger.info("Product images already point at the storefront media files.")
    return
  }

  await updateProductsWorkflow(container).run({
    input: { products: updates },
  })

  logger.info(`Updated images for ${updates.length} products.`)
}

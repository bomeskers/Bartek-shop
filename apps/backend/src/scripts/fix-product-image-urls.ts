/**
 * Repair product image URLs that were stored with the local file provider
 * default host, and point the extra t-shirt photo at the durable storefront file.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/fix-product-image-urls.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"

const LOCALHOST_STATIC = /^https?:\/\/localhost:9000\/static\//

const backendBase = () =>
  (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")

const storefrontBase = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")

const rewriteUrl = (url: string | null | undefined) => {
  if (!url) {
    return url ?? null
  }

  if (LOCALHOST_STATIC.test(url)) {
    return url.replace(LOCALHOST_STATIC, `${backendBase()}/static/`)
  }

  return url
}

export default async function fixProductImageUrls({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const durableExtras: Record<string, { match: string[]; filename: string }> = {
    "bartek-t-shirt": {
      match: ["black%20shirts-2.png", "tshirt-black-2.png"],
      filename: "tshirt-black-2.png",
    },
    "bartek-t-shirt-copy": {
      match: ["white%20shirts-2.png", "tshirt-white-2.png"],
      filename: "tshirt-white-2.png",
    },
  }
  const durableReady = Object.fromEntries(
    await Promise.all(
      Object.entries(durableExtras).map(async ([handle, extra]) => {
        const url = `${storefrontBase()}/media/products/${extra.filename}`
        const ready = await fetch(url, { method: "HEAD" })
          .then((response) => response.ok)
          .catch(() => false)
        return [handle, ready] as const
      })
    )
  )

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "thumbnail", "images.id", "images.url", "images.rank"],
  })

  const updates = products.flatMap((product) => {
    if (!product.id) {
      return []
    }

    const images = [...(product.images ?? [])]
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      .map((image) => {
        let url = rewriteUrl(image.url) || image.url
        const extra = product.handle ? durableExtras[product.handle] : undefined
        if (
          extra &&
          product.handle &&
          durableReady[product.handle] &&
          extra.match.some((part) => url?.includes(part))
        ) {
          url = `${storefrontBase()}/media/products/${extra.filename}`
        }
        return {
          id: image.id,
          url,
        }
      })

    const thumbnail = rewriteUrl(product.thumbnail)
    const currentById = new Map(
      (product.images ?? []).map((image) => [image.id, image.url])
    )
    const sameImages =
      currentById.size === images.length &&
      images.every((image) => currentById.get(image.id) === image.url)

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
    logger.info("Product image URLs are already public.")
    return
  }

  await updateProductsWorkflow(container).run({
    input: { products: updates },
  })

  logger.info(`Updated image URLs for ${updates.length} products.`)
}

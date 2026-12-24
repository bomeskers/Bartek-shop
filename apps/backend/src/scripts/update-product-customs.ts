/**
 * Idempotent catalog update: product and variant weight, origin country, and
 * HS code from PRODUCT_SHIPPING. Does not change shipping options or prices.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/update-product-customs.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { PRODUCT_SHIPPING } from "../lib/product-shipping"

export default async function updateProductCustoms({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "weight",
      "origin_country",
      "hs_code",
      "variants.id",
    ],
  })

  const productUpdates = products.flatMap((product) => {
    const shipping = product.handle ? PRODUCT_SHIPPING[product.handle] : undefined
    if (!shipping) {
      return []
    }
    return [
      {
        id: product.id,
        weight: shipping.weight,
        origin_country: shipping.origin_country,
        hs_code: shipping.hs_code,
      },
    ]
  })
  if (productUpdates.length) {
    await updateProductsWorkflow(container).run({
      input: { products: productUpdates },
    })
  }

  const variantUpdates = products.flatMap((product) => {
    const shipping = product.handle ? PRODUCT_SHIPPING[product.handle] : undefined
    if (!shipping) {
      return []
    }
    return (product.variants ?? []).flatMap((variant) =>
      variant?.id
        ? [
            {
              id: variant.id,
              weight: shipping.weight,
              origin_country: shipping.origin_country,
              hs_code: shipping.hs_code,
            },
          ]
        : []
    )
  })
  if (variantUpdates.length) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    })
  }

  logger.info(
    `Updated customs fields on ${productUpdates.length} products and ${variantUpdates.length} variants`
  )
}

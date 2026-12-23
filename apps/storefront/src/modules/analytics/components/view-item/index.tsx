"use client"

import { trackViewItem } from "@lib/analytics/ecommerce"
import { getPricesForVariant } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useRef } from "react"

const ViewItem = ({
  product,
  region,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}) => {
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) {
      return
    }

    sent.current = true
    const variant =
      product.variants?.find((entry) => entry.calculated_price) ??
      product.variants?.[0]
    const price = variant
      ? getPricesForVariant(
          variant as HttpTypes.StoreProductVariant & {
            calculated_price?: {
              calculated_amount: number
              original_amount: number
              calculated_amount_with_tax?: number | null
              original_amount_with_tax?: number | null
              currency_code: string
              calculated_price: { price_list_type: string }
            }
          }
        )
      : null

    trackViewItem(
      {
        item_id: variant?.id || product.id,
        item_name: product.title || "Item",
        item_variant: variant?.title || undefined,
        item_brand: "BARTEK",
        price: price?.calculated_price_number,
        quantity: 1,
      },
      price?.currency_code || region.currency_code,
      price?.calculated_price_number
    )
  }, [product, region.currency_code])

  return null
}

export default ViewItem

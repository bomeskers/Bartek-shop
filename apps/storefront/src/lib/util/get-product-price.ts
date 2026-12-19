import { HttpTypes } from "@medusajs/types"
import { getPercentageDiff } from "./get-percentage-diff"
import { convertToLocale } from "./money"

type CalculatedPrice = {
  calculated_amount: number
  original_amount: number
  calculated_amount_with_tax?: number | null
  original_amount_with_tax?: number | null
  currency_code: string
  calculated_price: {
    price_list_type: string
  }
}

type VariantWithPrice = HttpTypes.StoreProductVariant & {
  calculated_price?: CalculatedPrice
}

export const getAmountWithTax = (
  amountWithTax?: number | null,
  amount?: number | null
) => amountWithTax ?? amount ?? null

export const getCalculatedAmountWithTax = (
  price?: CalculatedPrice | HttpTypes.StoreProductVariant["calculated_price"] | null
) => getAmountWithTax(price?.calculated_amount_with_tax, price?.calculated_amount)

export const getOriginalAmountWithTax = (
  price?: CalculatedPrice | HttpTypes.StoreProductVariant["calculated_price"] | null
) => getAmountWithTax(price?.original_amount_with_tax, price?.original_amount)

export const getPricesForVariant = (variant: VariantWithPrice) => {
  const calculatedAmount = getCalculatedAmountWithTax(variant?.calculated_price)
  const originalAmount = getOriginalAmountWithTax(variant?.calculated_price)

  if (!calculatedAmount || !variant.calculated_price) {
    return null
  }

  return {
    calculated_price_number: calculatedAmount,
    calculated_price: convertToLocale({
      amount: calculatedAmount,
      currency_code: variant.calculated_price.currency_code,
    }),
    original_price_number: originalAmount ?? calculatedAmount,
    original_price: convertToLocale({
      amount: originalAmount ?? calculatedAmount,
      currency_code: variant.calculated_price.currency_code,
    }),
    currency_code: variant.calculated_price.currency_code,
    price_type: variant.calculated_price.calculated_price.price_list_type,
    percentage_diff: getPercentageDiff(
      originalAmount ?? calculatedAmount,
      calculatedAmount
    ),
  }
}

export function getProductPrice({
  product,
  variantId,
}: {
  product: HttpTypes.StoreProduct
  variantId?: string
}) {
  if (!product || !product.id) {
    throw new Error("No product provided")
  }

  const cheapestPrice = () => {
    if (!product || !product.variants?.length) {
      return null
    }

    const cheapestVariant = (product.variants as VariantWithPrice[])
      .filter((v) => !!v.calculated_price)
      .sort((a, b) => {
        return (
          (getCalculatedAmountWithTax(a.calculated_price) ?? 0) -
          (getCalculatedAmountWithTax(b.calculated_price) ?? 0)
        )
      })[0]

    return getPricesForVariant(cheapestVariant)
  }

  const variantPrice = () => {
    if (!product || !variantId) {
      return null
    }

    const variant = product.variants?.find(
      (v) => v.id === variantId || v.sku === variantId
    ) as VariantWithPrice | undefined

    if (!variant) {
      return null
    }

    return getPricesForVariant(variant)
  }

  return {
    product,
    cheapestPrice: cheapestPrice(),
    variantPrice: variantPrice(),
  }
}

import { HttpTypes } from "@medusajs/types"
import { getCalculatedAmountWithTax } from "./get-product-price"
import { isVariantInStock } from "./inventory"
import { convertToLocale } from "./money"
import { getPricedVariants } from "./product-structured-data"
import { formatDayRange, getRegionPolicies } from "./store-policies"

export const renderProductMarkdown = ({
  product,
  region,
  origin,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  origin: string
}) => {
  const productUrl = `${origin}/products/${product.handle}`
  const currency = region.currency_code
  const policies = getRegionPolicies(region)
  const optionTitles = new Map(
    (product.options ?? []).map((option) => [option.id, option.title])
  )

  const policyLines = policies
    ? `
- Shipping: shown at checkout, ships in ${formatDayRange(policies.handlingDays)} business days, delivery ${formatDayRange(policies.transitDays)} business days
- Returns: within ${policies.returnWindowDays} days of delivery, ${
        policies.freeReturns ? "free return shipping" : "return shipping paid by the customer"
      }`
    : ""

  const variants = getPricedVariants(product)
  const variantRows = variants.map((variant) => {
    const options = (variant.options ?? [])
      .map((value) => `${optionTitles.get(value.option_id ?? "") ?? "Option"}: ${value.value}`)
      .join(", ")
    const price = convertToLocale({
      amount: getCalculatedAmountWithTax(variant.calculated_price)!,
      currency_code: currency,
    })
    const stock = isVariantInStock(variant) ? "In stock" : "Out of stock"
    return `| ${options || variant.title} | ${variant.sku ?? ""} | ${price} | ${stock} | \`${variant.id}\` |`
  })

  const subtitle = product.subtitle?.trim()
  const heading = subtitle
    ? `# ${product.title}\n\n${subtitle}`
    : `# ${product.title}`

  return `${heading}

${product.description ?? ""}

- URL: ${productUrl}
- Availability: ${variants.some(isVariantInStock) ? "In stock" : "Out of stock"}${policyLines}

## Variants

| Options | SKU | Price | Availability | Variant ID |
| --- | --- | --- | --- | --- |
${variantRows.join("\n")}

## Buy

- Add to cart: POST \`variant_id={variant_id}&quantity={n}\` (form-encoded) to ${origin}/cart/add
- Checkout link: ${origin}/buy/{variant_id}:{quantity}

## Policies

- [Shipping information](${origin}/shipping)
- [Return policy](${origin}/returns)
- [Terms of service](${origin}/terms)
- [Privacy policy](${origin}/privacy)
- [Contact](${origin}/contact)
`
}

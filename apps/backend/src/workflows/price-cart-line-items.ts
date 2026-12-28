import {
  isDefined,
  isPresent,
  MathBN,
  MedusaError,
  PriceListType,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  parallelize,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  getVariantPriceSetsStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"

type PriceCartLineItemsInput = {
  cart: {
    id?: string
    currency_code?: string
    region_id?: string
    region?: { currency_code?: string } | null
    customer?: unknown
    customer_id?: string
    items?: PriceCartLineItemInput[]
    [key: string]: unknown
  }
  items?: PriceCartLineItemInput[]
  variants?: {
    id?: Array<string | undefined>
    fields?: string[]
  }
}

type PriceCartLineItemInput = {
  id?: string
  variant_id?: string | null
    quantity?: number | string
  unit_price?: number
  is_custom_price?: boolean
  is_tax_inclusive?: boolean
  compare_at_unit_price?: number | null
  title?: string
  subtitle?: string
  thumbnail?: string
  product_id?: string
  metadata?: Record<string, unknown> | null
  requires_shipping?: boolean
  [key: string]: unknown
}

const prepareLineItemData = ({
  item,
  variant,
  cartId,
  isCustomPrice,
  unitPrice,
  isTaxInclusive,
}: {
  item?: PriceCartLineItemInput
  variant?: any
  cartId?: string
  isCustomPrice?: boolean
  unitPrice?: number
  isTaxInclusive?: boolean
}) => {
  if (variant && !variant.product) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Variant does not have a product"
    )
  }

  if (item && MathBN.lte(item.quantity ?? 0, 0)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Item quantity must be greater than 0"
    )
  }

  let compareAtUnitPrice = item?.compare_at_unit_price
  const isSalePrice =
    variant?.calculated_price?.calculated_price?.price_list_type ===
    PriceListType.SALE

  if (
    !isPresent(compareAtUnitPrice) &&
    isSalePrice &&
    !MathBN.eq(
      variant.calculated_price?.original_amount,
      variant.calculated_price?.calculated_amount
    )
  ) {
    compareAtUnitPrice = variant.calculated_price.original_amount
  }

  const hasShippingProfile = isDefined(variant?.product?.shipping_profile?.id)
  const someInventoryRequiresShipping = !!variant?.inventory_items?.some(
    (inventoryItem: { inventory?: { requires_shipping?: boolean } }) =>
      !!inventoryItem.inventory?.requires_shipping
  )
  const requiresShipping = isDefined(item?.requires_shipping)
    ? item?.requires_shipping
    : hasShippingProfile || someInventoryRequiresShipping

  const lineItem: Record<string, unknown> = {
    quantity: item?.quantity,
    title: item?.title ?? variant?.product?.title,
    subtitle: item?.subtitle ?? variant?.title,
    thumbnail:
      item?.thumbnail ?? variant?.thumbnail ?? variant?.product?.thumbnail,
    product_id: variant?.product?.id ?? item?.product_id,
    product_title: item?.product_title ?? variant?.product?.title,
    product_description:
      item?.product_description ?? variant?.product?.description,
    product_subtitle: item?.product_subtitle ?? variant?.product?.subtitle,
    product_type: item?.product_type ?? variant?.product?.type?.value ?? null,
    product_type_id: item?.product_type_id ?? variant?.product?.type?.id ?? null,
    product_collection:
      item?.product_collection ?? variant?.product?.collection?.title ?? null,
    product_handle: item?.product_handle ?? variant?.product?.handle,
    variant_id: variant?.id,
    variant_sku: item?.variant_sku ?? variant?.sku,
    variant_barcode: item?.variant_barcode ?? variant?.barcode,
    variant_title: item?.variant_title ?? variant?.title,
    variant_option_values: item?.variant_option_values,
    is_discountable: item?.is_discountable ?? variant?.product?.discountable,
    is_giftcard: variant?.product?.is_giftcard ?? false,
    requires_shipping: requiresShipping,
    unit_price: unitPrice,
    compare_at_unit_price: compareAtUnitPrice,
    is_tax_inclusive: !!isTaxInclusive,
    metadata: item?.metadata ?? {},
  }

  if (isCustomPrice) {
    lineItem.is_custom_price = true
  }

  if (cartId) {
    lineItem.cart_id = cartId
  }

  return lineItem
}

const preparePricedLineItemsStep = createStep(
  "prepare-priced-line-items",
  async ({
    cart,
    items: inputItems,
    variantsData,
    calculatedPriceSets,
  }: {
    cart: PriceCartLineItemsInput["cart"]
    items?: PriceCartLineItemInput[]
    variantsData: any[]
    calculatedPriceSets: Record<string, any>
  }) => {
    const priceNotFound: string[] = []
    const variantNotFoundOrPublished: string[] = []
    const variantsById = new Map(
      (variantsData ?? []).map((variant) => [variant.id, variant])
    )

    const items = (inputItems ?? cart.items ?? []).map((item) => {
      const idLike = item.id ?? item.variant_id ?? ""
      let calculatedPriceSet =
        calculatedPriceSets[idLike] ?? calculatedPriceSets[item.variant_id ?? ""]
      const isCustomPrice = item.is_custom_price ?? isDefined(item.unit_price)

      if (!calculatedPriceSet && item.variant_id && !isCustomPrice) {
        priceNotFound.push(item.variant_id)
      }

      const variant = item.variant_id
        ? variantsById.get(item.variant_id)
        : undefined

      if (
        (item.variant_id && !variant) ||
        (variant && variant.product?.status !== ProductStatus.PUBLISHED)
      ) {
        variantNotFoundOrPublished.push(item.variant_id ?? "")
      }

      if (variant) {
        variant.calculated_price = calculatedPriceSet
      }

      let unitPrice = item.unit_price
      let isTaxInclusive = item.is_tax_inclusive

      if (variant && !isCustomPrice && calculatedPriceSet) {
        unitPrice = calculatedPriceSet.calculated_amount
        isTaxInclusive = calculatedPriceSet.is_calculated_price_tax_inclusive
      }

      return {
        selector: { id: item.id },
        data: prepareLineItemData({
          item,
          variant,
          cartId: cart.id,
          unitPrice,
          isTaxInclusive,
          isCustomPrice,
        }),
      }
    })

    if (variantNotFoundOrPublished.length > 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Variants ${variantNotFoundOrPublished.join(", ")} do not exist or belong to a product that is not published`
      )
    }

    if (priceNotFound.length > 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Variants with IDs ${priceNotFound.join(", ")} do not have a price`
      )
    }

    return new StepResponse({
      variants: variantsData,
      lineItems: items,
    })
  }
)

export const priceCartLineItemsWorkflow = createWorkflow(
  "price-cart-line-items",
  (input: PriceCartLineItemsInput) => {
    const variantIds = transform({ input }, ({ input }) => {
      if (input.variants?.id) {
        return input.variants.id.filter(Boolean)
      }

      return Array.from(
        new Set(
          (input.cart.items ?? input.items ?? []).map((item) => item.variant_id)
        )
      ).filter(Boolean)
    })

    const cartPricingContext = transform({ input }, ({ input }) => {
      const cart = input.cart
      const baseContext = {
        id: cart.id,
        sales_channel_id: cart.sales_channel_id,
        currency_code: cart.currency_code ?? cart.region?.currency_code,
        region_id: cart.region_id,
        shipping_address: cart.shipping_address,
        item_total: cart.item_total,
        total: cart.total,
        locale: cart.locale,
        customer: cart.customer,
        email: cart.email,
        region: cart.region,
        customer_id: cart.customer_id,
      }

      return (input.items ?? cart.items ?? [])
        .filter((item) => item.variant_id)
        .map((item) => ({
          id: item.id ?? item.variant_id,
          variantId: item.variant_id as string,
          context: {
            ...baseContext,
            quantity: item.quantity,
            is_custom_price: !!item.unit_price,
          },
        }))
    })

    const variantQueryFields = transform({ input }, ({ input }) => {
      return input.variants?.fields ?? ["id", "product.status"]
    })

    const [{ data: variantsData }, calculatedPriceSets] = parallelize(
      useQueryGraphStep({
        entity: "variants",
        fields: variantQueryFields,
        filters: { id: variantIds as string[] },
      }).config({ name: "fetch-priced-variants" }),
      getVariantPriceSetsStep({
        data: cartPricingContext as any,
      })
    )

    const priced = preparePricedLineItemsStep({
      cart: input.cart,
      items: input.items,
      variantsData,
      calculatedPriceSets,
    })

    return new WorkflowResponse(priced)
  }
)

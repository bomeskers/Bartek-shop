import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

export const cartFieldsForRefreshSteps = [
  "id",
  "email",
  "currency_code",
  "quantity",
  "subtotal",
  "original_item_total",
  "item_total",
  "locale",
  "total",
  "original_item_subtotal",
  "item_subtotal",
  "shipping_subtotal",
  "region_id",
  "metadata",
  "completed_at",
  "sales_channel_id",
  "region.*",
  "items.*",
  "items.product.id",
  "items.product.is_giftcard",
  "items.product.collection_id",
  "items.product.categories.id",
  "items.product.tags.id",
  "items.product.type_id",
  "items.product.weight",
  "items.variant.id",
  "items.variant.product.id",
  "items.variant.product.shipping_profile.id",
  "items.variant.weight",
  "items.variant.length",
  "items.variant.height",
  "items.variant.width",
  "items.variant.material",
  "items.adjustments.*",
  "items.tax_lines.*",
  "shipping_address.*",
  "shipping_methods.*",
  "shipping_methods.adjustments.*",
  "shipping_methods.tax_lines.*",
  "shipping_methods.shipping_option.shipping_option_type_id",
  "shipping_methods.shipping_option.shipping_profile_id",
  "customer.*",
  "customer.groups.*",
  "promotions.id",
  "promotions.code",
  "payment_collection.id",
  "payment_collection.raw_amount",
  "payment_collection.amount",
  "payment_collection.currency_code",
  "payment_collection.payment_sessions.id",
]

export const storeHasActivePromotionsStep = createStep(
  "store-has-active-promotions",
  async (_, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["id"],
      filters: { status: "active" },
      pagination: { take: 1 },
    })

    return new StepResponse(promotions.length > 0)
  }
)

export const cartNeedsPromotionRefreshStep = createStep(
  "cart-needs-promotion-refresh",
  async ({ cart_id }: { cart_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["id", "promotions.id"],
      filters: { id: cart_id },
    })
    const cart = carts[0] as
      | { promotions?: Array<{ id?: string } | null> | null }
      | undefined

    if (cart?.promotions?.some((promotion) => promotion?.id)) {
      return new StepResponse(true)
    }

    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["id"],
      filters: { status: "active" },
      pagination: { take: 1 },
    })

    return new StepResponse(promotions.length > 0)
  }
)

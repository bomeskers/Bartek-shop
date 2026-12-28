import {
  CartWorkflowEvents,
  deduplicate,
  isDefined,
} from "@medusajs/framework/utils"
import {
  createWorkflow,
  parallelize,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  acquireLockStep,
  confirmVariantInventoryWorkflow,
  createLineItemsStep,
  emitEventStep,
  getLineItemActionsStep,
  getLineItemPricingQuantitiesStep,
  getTranslatedLineItemsStep,
  refreshCartItemsWorkflow,
  refreshCartShippingMethodsWorkflow,
  refreshPaymentCollectionForCartWorkflow,
  releaseLockStep,
  updateLineItemsStep,
  upsertTaxLinesWorkflow,
  useQueryGraphStep,
  validateCartStep,
  validateLineItemPricesStep,
} from "@medusajs/medusa/core-flows"
import { cartRefreshMode } from "../lib/cart-refresh"
import {
  cartFieldsForRefreshSteps,
  storeHasAutomaticPromotionsStep,
} from "./cart-promotion-refresh"
import { priceCartLineItemsWorkflow } from "./price-cart-line-items"

type AddStoreCartLineItemInput = {
  cart_id: string
  items: {
    variant_id: string
    quantity: number
    metadata?: Record<string, unknown> | null
  }[]
  additional_data?: Record<string, unknown> | null
}

const cartFieldsForAdd = [
  "completed_at",
  "locale",
  "id",
  "sales_channel_id",
  "currency_code",
  "region_id",
  "shipping_address.city",
  "shipping_address.country_code",
  "shipping_address.province",
  "shipping_address.postal_code",
  "promotions.id",
  "shipping_methods.id",
  "payment_collection.id",
  "items.tax_lines.id",
  "item_total",
  "total",
  "customer.id",
  "email",
  "customer.groups.id",
]

const variantFieldsForAdd = deduplicate([
  "id",
  "title",
  "sku",
  "manage_inventory",
  "allow_backorder",
  "requires_shipping",
  "is_discountable",
  "variant_option_values",
  "barcode",
  "thumbnail",
  "product.id",
  "product.title",
  "product.description",
  "product.status",
  "product.subtitle",
  "product.thumbnail",
  "product.type.value",
  "product.type.id",
  "product.collection.id",
  "product.collection.title",
  "product.handle",
  "product.discountable",
  "product.is_giftcard",
  "product.shipping_profile.id",
  "inventory_items.inventory_item_id",
  "inventory_items.required_quantity",
  "inventory_items.inventory.id",
  "inventory_items.inventory.requires_shipping",
  "inventory_items.inventory.location_levels.id",
  "inventory_items.inventory.location_levels.stocked_quantity",
  "inventory_items.inventory.location_levels.reserved_quantity",
  "inventory_items.inventory.location_levels.location_id",
  "inventory_items.inventory.location_levels.raw_stocked_quantity",
  "inventory_items.inventory.location_levels.raw_reserved_quantity",
  "inventory_items.inventory.location_levels.stock_locations.id",
  "inventory_items.inventory.location_levels.stock_locations.name",
  "inventory_items.inventory.location_levels.stock_locations.sales_channels.id",
  "inventory_items.inventory.location_levels.stock_locations.sales_channels.name",
])

export const addStoreCartLineItemWorkflow = createWorkflow(
  "add-store-cart-line-item",
  (input: AddStoreCartLineItemInput) => {
    acquireLockStep({
      key: input.cart_id,
      timeout: 2,
      ttl: 10,
    })

    const [{ data: cart }, automatic] = parallelize(
      useQueryGraphStep({
        entity: "cart",
        filters: { id: input.cart_id },
        fields: cartFieldsForAdd,
        options: { throwIfKeyNotFound: true, isList: false },
      }).config({ name: "get-cart" }),
      storeHasAutomaticPromotionsStep()
    )

    validateCartStep({ cart: cart as any })

    const variantIds = transform({ input }, ({ input }) =>
      (input.items ?? []).map((item) => item.variant_id).filter(Boolean)
    )

    const pricingQuantities = getLineItemPricingQuantitiesStep({
      id: input.cart_id,
      items: input.items,
    })

    const itemsToPrice = transform(
      { items: input.items, pricingQuantities },
      ({ items, pricingQuantities }) =>
        (items ?? []).map((item, index) => ({
          ...item,
          quantity: pricingQuantities[index] ?? item.quantity,
        }))
    )

    const priced = priceCartLineItemsWorkflow.runAsStep({
      input: {
        cart: cart as any,
        items: itemsToPrice as any,
        variants: {
          id: variantIds,
          fields: variantFieldsForAdd,
        },
      },
    })

    const lineItems = transform(
      { items: priced.lineItems, originalItems: input.items },
      ({ items, originalItems }) =>
        items.map((item, index) => ({
          ...item.data,
          quantity: originalItems?.[index]?.quantity ?? item.data.quantity,
        }))
    )

    validateLineItemPricesStep({ items: lineItems as any })

    const { itemsToCreate = [], itemsToUpdate = [] } = getLineItemActionsStep({
      id: cart.id,
      items: lineItems as any,
    })

    const itemsToConfirmInventory = transform(
      { itemsToUpdate, itemsToCreate },
      (data) =>
        data.itemsToUpdate
          .concat(data.itemsToCreate as any)
          .filter((item) =>
            isDefined("data" in item ? item.data?.variant_id : item.variant_id)
          )
    )

    confirmVariantInventoryWorkflow.runAsStep({
      input: {
        sales_channel_id: cart.sales_channel_id as string,
        variants: priced.variants,
        items: input.items,
        itemsToUpdate: itemsToConfirmInventory as any,
      },
    })

    const itemsToCreateVariants = transform(
      { itemsToCreate, variants: priced.variants },
      (data) => {
        if (!data.itemsToCreate?.length) {
          return []
        }
        const variantsMap = new Map(
          data.variants?.map((variant) => [variant.id, variant])
        )
        return data.itemsToCreate
          .map((item) => item.variant_id && variantsMap.get(item.variant_id))
          .filter(Boolean)
      }
    )

    const translatedItemsToCreate = getTranslatedLineItemsStep({
      items: itemsToCreate,
      variants: itemsToCreateVariants,
      locale: cart.locale,
    })

    const [createdLineItems, updatedLineItems] = parallelize(
      createLineItemsStep({
        id: cart.id,
        items: translatedItemsToCreate,
      }),
      updateLineItemsStep({
        id: cart.id,
        items: itemsToUpdate,
      })
    )

    const allItems = transform(
      { createdLineItems, updatedLineItems },
      ({ createdLineItems = [], updatedLineItems = [] }) =>
        createdLineItems.concat(updatedLineItems)
    )

    const refresh = transform({ cart, automatic }, ({ cart, automatic }) =>
      cartRefreshMode(cart, automatic)
    )

    const additionalData = transform({ input }, ({ input }) => {
      return input.additional_data ?? undefined
    })

    when(
      "refresh-cart-with-promotions",
      { refresh },
      ({ refresh }) => refresh === "promotions"
    ).then(() => {
      refreshCartItemsWorkflow.runAsStep({
        input: {
          cart_id: input.cart_id,
          items: allItems,
          additional_data: additionalData,
        },
      })
    })

    const checkoutCart = when(
      "load-cart-for-checkout-refresh",
      { refresh },
      ({ refresh }) => refresh === "checkout"
    ).then(() => {
      const { data: refreshedCart } = useQueryGraphStep({
        entity: "cart",
        fields: cartFieldsForRefreshSteps,
        filters: { id: input.cart_id },
        options: { isList: false },
      }).config({ name: "refetch-cart-without-promotions" })

      return refreshedCart
    })

    // With no shipping or payment, let Medusa load just its tax context.
    when("refresh-item-taxes", { refresh }, ({ refresh }) =>
      refresh === "tax" || refresh === "checkout"
    ).then(() => {
      const taxInput = transform(
        { checkoutCart, allItems, input },
        ({ checkoutCart, allItems, input }) => ({
          cart_id: input.cart_id,
          cart: checkoutCart,
          items: allItems,
          shipping_methods: checkoutCart?.shipping_methods ?? [],
        })
      )

      upsertTaxLinesWorkflow.runAsStep({
        input: taxInput as any,
      })
    })

    when("refresh-shipping", { checkoutCart }, ({ checkoutCart }) =>
      Boolean(checkoutCart?.shipping_methods?.length)
    ).then(() => {
      refreshCartShippingMethodsWorkflow.runAsStep({
        input: {
          cart: checkoutCart!,
          additional_data: additionalData,
        },
      })
    })

    when("refresh-payment", { checkoutCart }, ({ checkoutCart }) =>
      Boolean(checkoutCart?.payment_collection)
    ).then(() => {
      refreshPaymentCollectionForCartWorkflow.runAsStep({
        input: { cart: checkoutCart! },
      })
    })

    parallelize(
      emitEventStep({
        eventName: CartWorkflowEvents.UPDATED,
        data: { id: cart.id },
      }),
      releaseLockStep({
        key: cart.id,
      })
    )

    return new WorkflowResponse(void 0)
  }
)

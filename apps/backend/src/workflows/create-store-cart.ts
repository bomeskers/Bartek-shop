import {
  CartWorkflowEvents,
  deduplicate,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  parallelize,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  confirmVariantInventoryWorkflow,
  createCartsStep,
  createCartWorkflow,
  CreateCartWorkflowInput,
  emitEventStep,
  findOneOrAnyRegionStep,
  findOrCreateCustomerStep,
  findSalesChannelStep,
  getTranslatedLineItemsStep,
  prepareCartToCreateStep,
  updateTaxLinesWorkflow,
} from "@medusajs/medusa/core-flows"
import { storeHasAutomaticPromotionsStep } from "./cart-promotion-refresh"
import { priceCartLineItemsWorkflow } from "./price-cart-line-items"

type CreateStoreCartInput = CreateCartWorkflowInput

const variantFieldsForCreate = deduplicate([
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

const validateSalesChannelStep = createStep(
  "validate-sales-channel",
  async ({ salesChannel }: { salesChannel?: { id?: string } | null }) => {
    if (!salesChannel?.id) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Sales channel is required when creating a cart. Either provide a sales channel ID or set the default sales channel for the store."
      )
    }

    return new StepResponse(void 0)
  }
)

export const createStoreCartWorkflow = createWorkflow(
  "create-store-cart",
  (input: CreateStoreCartInput) => {
    const automatic = storeHasAutomaticPromotionsStep()
    const needsPromotions = transform(
      { automatic, input },
      ({ automatic, input }) => automatic || Boolean(input.promo_codes?.length)
    )

    const createdWithPromotions = when(
      "create-cart-with-promotions",
      { needsPromotions },
      ({ needsPromotions }) => needsPromotions
    ).then(() => {
      return createCartWorkflow.runAsStep({
        input,
      })
    })

    const createdWithoutPromotions = when(
      "create-cart-without-promotions",
      { needsPromotions },
      ({ needsPromotions }) => !needsPromotions
    ).then(() => {
      const variantIds = transform({ input }, ({ input }) =>
        (input.items ?? []).map((item) => item.variant_id).filter(Boolean)
      )

      const [salesChannel, region, customerData] = parallelize(
        findSalesChannelStep({
          salesChannelId: input.sales_channel_id,
        }),
        findOneOrAnyRegionStep({
          regionId: input.region_id,
        }),
        findOrCreateCustomerStep({
          customerId: input.customer_id,
          email: input.email,
          hasAccount: false,
        })
      )

      validateSalesChannelStep({ salesChannel })

      const pricingInput = transform(
        { input, region, customerData, variantIds },
        (data) => ({
          cart: {
            currency_code: data.input.currency_code,
            region: data.region,
            region_id: data.region?.id,
            customer_id: data.customerData.customer?.id,
            customer: data.customerData.customer ?? undefined,
          },
          items: data.input.items,
          setPricingContextResult: {},
          variants: {
            id: data.variantIds,
            fields: variantFieldsForCreate,
          },
        })
      )

      const { variants, lineItems } = priceCartLineItemsWorkflow.runAsStep({
        input: pricingInput as any,
      })

      confirmVariantInventoryWorkflow.runAsStep({
        input: {
          sales_channel_id: salesChannel.id,
          variants,
          items: transform({ input }, ({ input }) => input.items ?? []),
        },
      })

      const cartInput = prepareCartToCreateStep({
        input,
        region,
        customerData,
        salesChannel,
      })

      const itemsToCreate = transform({ lineItems }, (data) =>
        data.lineItems.map((item) => item.data)
      )

      const translatedItems = getTranslatedLineItemsStep({
        items: itemsToCreate as any,
        variants,
        locale: input.locale,
      })

      const cartToCreate = transform(
        { cartInput, translatedItems },
        (data) => {
          data.cartInput.items = data.translatedItems as any
          return data.cartInput
        }
      )

      const carts = createCartsStep([cartToCreate])
      const cart = transform({ carts }, (data) => data.carts?.[0])

      // The prepared input includes Medusa's single-country region default.
      return transform({ cart, cartInput }, ({ cart, cartInput }) => ({
        cart,
        hasDestination: Boolean(cartInput.shipping_address),
      }))
    })

    when("has-tax-destination", { createdWithoutPromotions }, (data) =>
      Boolean(data.createdWithoutPromotions?.hasDestination)
    ).then(() => {
      updateTaxLinesWorkflow.runAsStep({
        input: { cart_id: createdWithoutPromotions!.cart.id },
      })
    })

    when("notify-cart-created", { createdWithoutPromotions }, (data) =>
      Boolean(data.createdWithoutPromotions)
    ).then(() => {
      // A newly created cart has no payment collection to refresh.
      emitEventStep({
        eventName: CartWorkflowEvents.CREATED,
        data: { id: createdWithoutPromotions!.cart.id },
      })
    })

    const cart = transform(
      { createdWithPromotions, createdWithoutPromotions },
      ({ createdWithPromotions, createdWithoutPromotions }) =>
        createdWithPromotions ?? createdWithoutPromotions?.cart
    )

    return new WorkflowResponse(cart)
  }
)

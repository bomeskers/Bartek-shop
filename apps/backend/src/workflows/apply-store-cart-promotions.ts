import {
  ContainerRegistrationKeys,
  MedusaError,
  PromotionActions,
} from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  findOrCreateCustomerStep,
  updateCartPromotionsWorkflow,
  updateCartsStep,
} from "@medusajs/medusa/core-flows"

type ApplyStoreCartPromotionsInput = {
  cart_id: string
  promo_codes: string[]
  action: PromotionActions
}

type PromotionRecord = {
  code?: string | null
  status?: string | null
  campaign?: {
    starts_at?: string | Date | null
    ends_at?: string | Date | null
  } | null
}

type CartPromotionRecord = {
  promotions?: Array<{ code?: string | null } | null> | null
  items?: Array<{
    adjustments?: Array<{ code?: string | null } | null> | null
  } | null> | null
  shipping_methods?: Array<{
    adjustments?: Array<{ code?: string | null } | null> | null
  } | null> | null
}

const appliedCodesFromCart = (cart: CartPromotionRecord | undefined) => {
  const codes = new Set<string>()

  for (const promotion of cart?.promotions ?? []) {
    if (promotion?.code) {
      codes.add(promotion.code)
    }
  }

  for (const item of cart?.items ?? []) {
    for (const adjustment of item?.adjustments ?? []) {
      if (adjustment?.code) {
        codes.add(adjustment.code)
      }
    }
  }

  for (const method of cart?.shipping_methods ?? []) {
    for (const adjustment of method?.adjustments ?? []) {
      if (adjustment?.code) {
        codes.add(adjustment.code)
      }
    }
  }

  return codes
}

const messageForUnappliedCode = (
  code: string,
  promotion: PromotionRecord | undefined
) => {
  if (!promotion) {
    return `Promotion code ${code} is not valid`
  }

  if (promotion.status !== "active") {
    return `Promotion code ${code} is not active`
  }

  const now = Date.now()
  const startsAt = promotion.campaign?.starts_at
    ? new Date(promotion.campaign.starts_at).getTime()
    : null
  const endsAt = promotion.campaign?.ends_at
    ? new Date(promotion.campaign.ends_at).getTime()
    : null

  if (startsAt && startsAt > now) {
    return `Promotion code ${code} is not valid yet`
  }

  if (endsAt && endsAt <= now) {
    return `Promotion code ${code} has expired`
  }

  return `Promotion code ${code} does not apply to the items in your cart`
}

export const readCartCustomerForPromotionsStep = createStep(
  "read-cart-customer-for-promotions",
  async (
    {
      cart_id,
      action,
    }: {
      cart_id: string
      action: PromotionActions
    },
    { container }
  ) => {
    if (action === PromotionActions.REMOVE) {
      return new StepResponse({
        email: null as string | null,
        attach: false,
      })
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["id", "email", "customer_id"],
      filters: { id: cart_id },
    })
    const cart = carts[0] as
      | { email?: string | null; customer_id?: string | null }
      | undefined
    const email = cart?.email?.trim() || null

    return new StepResponse({
      email,
      attach: !cart?.customer_id && Boolean(email),
    })
  }
)

export const verifyAppliedPromotionCodesStep = createStep(
  "verify-applied-promotion-codes",
  async (
    {
      cart_id,
      promo_codes,
    }: {
      cart_id: string
      promo_codes: string[]
    },
    { container }
  ) => {
    const codes = [...new Set(promo_codes.map((code) => code.trim()).filter(Boolean))]

    if (!codes.length) {
      return new StepResponse(void 0)
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "promotions.code",
        "items.adjustments.code",
        "shipping_methods.adjustments.code",
      ],
      filters: { id: cart_id },
    })
    const applied = appliedCodesFromCart(carts[0] as CartPromotionRecord | undefined)
    const missing = codes.filter((code) => !applied.has(code))

    if (!missing.length) {
      return new StepResponse(void 0)
    }

    const { data: promotions } = await query.graph({
      entity: "promotion",
      fields: ["code", "status", "campaign.starts_at", "campaign.ends_at"],
      filters: { code: missing },
    })
    const promotionsByCode = new Map(
      (promotions as PromotionRecord[])
        .filter((promotion) => promotion.code)
        .map((promotion) => [promotion.code as string, promotion])
    )

    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      messageForUnappliedCode(missing[0], promotionsByCode.get(missing[0]))
    )
  }
)

export const applyStoreCartPromotionsWorkflow = createWorkflow(
  "apply-store-cart-promotions",
  function (input: ApplyStoreCartPromotionsInput) {
    const cartCustomer = readCartCustomerForPromotionsStep({
      cart_id: input.cart_id,
      action: input.action,
    })

    when(
      "attach-guest-customer-for-promotions",
      { cartCustomer },
      ({ cartCustomer }) => cartCustomer.attach
    ).then(() => {
      const customerData = findOrCreateCustomerStep(
        transform({ cartCustomer }, ({ cartCustomer }) => ({
          email: cartCustomer.email,
          hasAccount: false,
        }))
      )

      updateCartsStep(
        transform({ input, customerData }, ({ input, customerData }) => [
          {
            id: input.cart_id,
            customer_id: customerData.customer
              ? customerData.customer.id
              : undefined,
          },
        ])
      )
    })

    updateCartPromotionsWorkflow.runAsStep({
      input: {
        cart_id: input.cart_id,
        promo_codes: input.promo_codes,
        action: input.action,
        force_refresh_payment_collection: true,
      },
    })

    const codesToVerify = transform({ input }, ({ input }) =>
      input.action === PromotionActions.REMOVE ? [] : input.promo_codes
    )

    verifyAppliedPromotionCodesStep({
      cart_id: input.cart_id,
      promo_codes: codesToVerify,
    })

    return new WorkflowResponse(void 0)
  }
)

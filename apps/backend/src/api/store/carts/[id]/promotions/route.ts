import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { MedusaError, PromotionActions } from "@medusajs/framework/utils"
import { refetchCart } from "@medusajs/medusa/api/store/carts/helpers"
import { applyStoreCartPromotionsWorkflow } from "../../../../../workflows/apply-store-cart-promotions"

const promotionErrorMessage = (error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : ""

  if (/customer_id.+budget/i.test(message)) {
    return "Enter your email address before applying this promotion code"
  }

  return null
}

export async function POST(
  req: AuthenticatedMedusaRequest<HttpTypes.StoreCartAddPromotion>,
  res: MedusaResponse<HttpTypes.StoreCartResponse>
) {
  try {
    await applyStoreCartPromotionsWorkflow(req.scope).run({
      input: {
        cart_id: req.params.id,
        promo_codes: req.validatedBody.promo_codes,
        action:
          req.validatedBody.promo_codes.length > 0
            ? PromotionActions.ADD
            : PromotionActions.REPLACE,
      },
    })
  } catch (error) {
    const message = promotionErrorMessage(error)
    if (message) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
    }

    throw error
  }

  const cart = await refetchCart(
    req.params.id,
    req.scope,
    req.queryConfig.fields
  )

  res.status(200).json({ cart })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest<HttpTypes.StoreCartRemovePromotion>,
  res: MedusaResponse<HttpTypes.StoreCartResponse>
) {
  await applyStoreCartPromotionsWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      promo_codes: req.validatedBody.promo_codes,
      action: PromotionActions.REMOVE,
    },
  })

  const cart = await refetchCart(
    req.params.id,
    req.scope,
    req.queryConfig.fields
  )

  res.status(200).json({ cart })
}

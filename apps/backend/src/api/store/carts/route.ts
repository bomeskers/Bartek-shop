import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { AdditionalData, HttpTypes } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { refetchCart } from "@medusajs/medusa/api/store/carts/helpers"
import { cartTiming } from "../../../lib/cart-timing"
import { createStoreCartWorkflow } from "../../../workflows/create-store-cart"

export async function POST(
  req: AuthenticatedMedusaRequest<HttpTypes.StoreCreateCart & AdditionalData>,
  res: MedusaResponse<HttpTypes.StoreCartResponse>
) {
  const timing = cartTiming("create", req.scope)
  const { result } = await createStoreCartWorkflow(req.scope).run({
    events: timing.events,
    input: {
      ...req.validatedBody,
      customer_id: req.auth_context?.actor_id,
    } as any,
  })

  if (!result?.id) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Failed to create cart"
    )
  }

  const refetchStart = performance.now()
  const cart = await refetchCart(result.id, req.scope, req.queryConfig.fields)
  timing.finish(res, refetchStart)

  res.status(200).json({ cart })
}

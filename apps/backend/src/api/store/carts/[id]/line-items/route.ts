import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { AdditionalData, HttpTypes } from "@medusajs/framework/types"
import { refetchCart } from "@medusajs/medusa/api/store/carts/helpers"
import { cartTiming } from "../../../../../lib/cart-timing"
import { addStoreCartLineItemWorkflow } from "../../../../../workflows/add-store-cart-line-item"

export async function POST(
  req: AuthenticatedMedusaRequest<
    HttpTypes.StoreAddCartLineItem & AdditionalData
  >,
  res: MedusaResponse<HttpTypes.StoreCartResponse>
) {
  const timing = cartTiming("add", req.scope)
  await addStoreCartLineItemWorkflow(req.scope).run({
    events: timing.events,
    input: {
      cart_id: req.params.id,
      items: [req.validatedBody],
      additional_data: req.validatedBody.additional_data,
    },
  })

  const refetchStart = performance.now()
  const cart = await refetchCart(
    req.params.id,
    req.scope,
    req.queryConfig.fields
  )

  timing.finish(res, refetchStart)
  res.status(200).json({ cart })
}

import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { AdditionalData, HttpTypes } from "@medusajs/framework/types"
import { refetchCart } from "@medusajs/medusa/api/store/carts/helpers"
import { addStoreCartLineItemWorkflow } from "../../../../../workflows/add-store-cart-line-item"

export async function POST(
  req: AuthenticatedMedusaRequest<
    HttpTypes.StoreAddCartLineItem & AdditionalData
  >,
  res: MedusaResponse<HttpTypes.StoreCartResponse>
) {
  await addStoreCartLineItemWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      items: [req.validatedBody],
      additional_data: req.validatedBody.additional_data,
    },
  })

  const cart = await refetchCart(
    req.params.id,
    req.scope,
    req.queryConfig.fields
  )

  res.status(200).json({ cart })
}

import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { savePickupShowWorkflow } from "../../../../../workflows/save-pickup-show"
import type { StorePickupShow } from "./validators"

export async function POST(
  req: MedusaStoreRequest<StorePickupShow>,
  res: MedusaResponse
) {
  const { result } = await savePickupShowWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      cart_id: req.params.id,
      customer_id: req.auth_context?.actor_id,
      sales_channel_ids: req.publishable_key_context.sales_channel_ids,
    },
  })
  res.json(result)
}

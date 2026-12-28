import {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { listShippingOptionsForCartWorkflow } from "@medusajs/medusa/core-flows"
import {
  loadCartPackContext,
  loadShippingOptionPackData,
} from "../../../lib/cart-pack"
import { filterOptionsForCart } from "../../../lib/product-shipping"

export async function GET(
  req: MedusaRequest<{}, HttpTypes.StoreGetShippingOptionList>,
  res: MedusaResponse<HttpTypes.StoreShippingOptionListResponse>
) {
  const { cart_id, is_return } = req.filterableFields
  const { result: shipping_options } =
    await listShippingOptionsForCartWorkflow(req.scope).run({
      input: {
        cart_id,
        is_return: !!is_return,
        fields: req.queryConfig.fields,
      },
    })

  const cartId = typeof cart_id === "string" ? cart_id : null
  if (!cartId) {
    res.json({ shipping_options })
    return
  }

  const packCart = await loadCartPackContext(req.scope, cartId)
  if (!packCart) {
    res.json({ shipping_options })
    return
  }

  const packData = await loadShippingOptionPackData(
    req.scope,
    shipping_options.map((option) => option.id)
  )
  const allowedIds = new Set(
    filterOptionsForCart(
      shipping_options.map((option) => ({
        id: option.id,
        data: option.data ?? packData.get(option.id) ?? null,
      })),
      packCart.items,
      packCart.country_code
    ).map((option) => option.id)
  )

  res.json({
    shipping_options: shipping_options.filter((option) =>
      allowedIds.has(option.id)
    ),
  })
}

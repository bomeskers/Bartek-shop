import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  dropInvalidCartShippingMethods,
  loadCartPackContext,
  loadShippingOptionPackData,
  shippingOptionMatchesCart,
} from "../../lib/cart-pack"
import { filterOptionsForCart } from "../../lib/product-shipping"

const cartIdFromRequest = (req: MedusaRequest) => {
  const queryId = req.query?.cart_id
  if (typeof queryId === "string" && queryId) {
    return queryId
  }
  const filterable = (req as { filterableFields?: { cart_id?: string } })
    .filterableFields?.cart_id
  return typeof filterable === "string" ? filterable : null
}

const optionIdsFromBody = (body: unknown) => {
  if (!body) {
    return []
  }
  if (Array.isArray(body)) {
    return body.flatMap((entry) =>
      entry && typeof entry === "object" && "option_id" in entry
        ? [String((entry as { option_id: string }).option_id)]
        : []
    )
  }
  if (typeof body === "object" && "option_id" in body) {
    return [String((body as { option_id: string }).option_id)]
  }
  return []
}

export async function filterStoreShippingOptions(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const cartId = cartIdFromRequest(req)
  if (!cartId) {
    next()
    return
  }

  const cart =
    (await dropInvalidCartShippingMethods(req.scope, cartId)) ??
    (await loadCartPackContext(req.scope, cartId))
  if (!cart) {
    next()
    return
  }

  const originalJson = res.json.bind(res)
  res.json = ((body: { shipping_options?: Array<{ id?: string }> }) => {
    const options = body?.shipping_options
    if (!options?.length) {
      return originalJson(body)
    }

    void loadShippingOptionPackData(
      req.scope,
      options.flatMap((option) => (option.id ? [option.id] : []))
    )
      .then((packData) => {
        originalJson({
          ...body,
          shipping_options: filterOptionsForCart(
            options.map((option) => ({
              ...option,
              data: option.id ? packData.get(option.id) : undefined,
            })),
            cart.items,
            cart.country_code
          ),
        })
      })
      .catch(next)

    return res
  }) as typeof res.json

  next()
}

export async function validateCartShippingMethod(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) {
  try {
    const cartId = req.params?.id
    const optionIds = optionIdsFromBody(
      (req as { validatedBody?: unknown }).validatedBody ?? req.body
    )
    if (!cartId || !optionIds.length) {
      next()
      return
    }

    for (const optionId of optionIds) {
      const matches = await shippingOptionMatchesCart(
        req.scope,
        cartId,
        optionId
      )
      if (!matches) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "This shipping option is not available for the current cart."
        )
      }
    }
    next()
  } catch (error) {
    next(error)
  }
}

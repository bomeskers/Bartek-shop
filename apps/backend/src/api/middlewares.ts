import {
  allowFields,
  configureStoreSearch,
  defineMiddlewares,
} from "@medusajs/framework/http"
import {
  filterStoreShippingOptions,
  validateCartShippingMethod,
} from "./utils/filter-shipping-options"

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ["POST"],
      matcher: "/webhooks/sendcloud",
      bodyParser: { preserveRawBody: true },
    },
    {
      method: ["GET"],
      matcher: "/store/shipping-options",
      middlewares: [filterStoreShippingOptions],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/shipping-methods",
      middlewares: [validateCartShippingMethod],
    },
    {
      matcher: "/store/orders/:id",
      middlewares: [
        allowFields(
          "fulfillments",
          "fulfillments.id",
          "fulfillments.data",
          "fulfillments.shipped_at",
          "fulfillments.labels",
          "fulfillments.labels.tracking_number",
          "fulfillments.labels.tracking_url"
        ),
      ],
    },
  ],
})

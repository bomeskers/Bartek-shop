import {
  allowFields,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import { StorePickupShow } from "./store/carts/[id]/pickup-show/validators"

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/carts/:id/pickup-show",
      middlewares: [validateAndTransformBody(StorePickupShow)],
    },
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
      matcher: "/store/orders/:id",
      middlewares: [
        allowFields(
          "metadata",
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

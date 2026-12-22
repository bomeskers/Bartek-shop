/**
 * Render shop email templates to HTML files for visual review.
 *
 *   pnpm --filter @dtc/backend exec medusa exec ./src/scripts/preview-shop-emails.ts
 */
import { mkdirSync, writeFileSync } from "fs"
import path from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { render } from "@react-email/render"
import { EmailVerificationEmail } from "../modules/resend/emails/email-verification"
import { OrderCanceledEmail } from "../modules/resend/emails/order-canceled"
import { OrderPlacedEmail } from "../modules/resend/emails/order-placed"
import { OrderShippedEmail } from "../modules/resend/emails/order-shipped"
import { PasswordResetEmail } from "../modules/resend/emails/password-reset"

export default async function previewShopEmails({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const outDir = path.join("/tmp", "bartek-email-preview")
  mkdirSync(outDir, { recursive: true })

  const files: Record<string, string> = {
    "order-placed.html": await render(
      OrderPlacedEmail({
        order_url: "http://localhost:8000/nl/order/order_preview/confirmed",
        order: {
          id: "order_preview",
          display_id: 12,
          created_at: "2026-12-20T10:00:00.000Z",
          email: "fan@example.com",
          currency_code: "eur",
          total: 58.73,
          item_total: 51,
          shipping_total: 7.73,
          discount_total: 0,
          tax_total: 10.19,
          items: [
            {
              id: "item_tshirt",
              product_title: "BARTEK T-shirt",
              variant_title: "Medium / Man",
              thumbnail: "http://localhost:8000/media/products/tshirt-black.png",
              quantity: 1,
              unit_price: 20,
              total: 20,
            },
            {
              id: "item_vinyl",
              product_title: "BARTEK – BARTEK",
              variant_title: "12″ Vinyl",
              thumbnail: "http://localhost:8000/media/products/vinyl-12.jpg",
              quantity: 1,
              unit_price: 25,
              total: 25,
            },
            {
              id: "item_lighter",
              product_title: "BARTEK Lighter",
              variant_title: "BARTEK Lighter",
              thumbnail: "http://localhost:8000/media/products/lighter.png",
              quantity: 2,
              unit_price: 3,
              total: 6,
            },
          ],
          shipping_methods: [
            { id: "sm_preview", name: "PostNL Standard", total: 7.73 },
          ],
          shipping_address: {
            first_name: "Alex",
            last_name: "de Vries",
            address_1: "Damrak 1",
            postal_code: "1012LG",
            city: "Amsterdam",
            country_code: "nl",
          },
        },
      })
    ),
    "order-canceled.html": await render(
      OrderCanceledEmail({
        order: {
          id: "order_preview",
          display_id: 12,
          currency_code: "eur",
          total: 45,
          items: [
            {
              id: "item_tshirt",
              product_title: "BARTEK T-shirt",
              variant_title: "Medium / Man",
              thumbnail: "http://localhost:8000/media/products/tshirt-black.png",
              quantity: 1,
              unit_price: 20,
              total: 20,
            },
            {
              id: "item_vinyl",
              product_title: "BARTEK – BARTEK",
              variant_title: "12″ Vinyl",
              thumbnail: "http://localhost:8000/media/products/vinyl-12.jpg",
              quantity: 1,
              unit_price: 25,
              total: 25,
            },
          ],
          shipping_address: {
            first_name: "Alex",
          },
        },
      })
    ),
    "order-shipped.html": await render(
      OrderShippedEmail({
        display_id: 12,
        order_url: "http://localhost:8000/nl/order/order_preview/confirmed",
        tracking_number: "3SBARTEK1234567",
        tracking_url: "https://jouw.postnl.nl/track-and-trace/3SBARTEK1234567",
        carrier: "PostNL",
      })
    ),
    "email-verification.html": await render(
      EmailVerificationEmail({
        verification_url:
          "http://localhost:8000/nl/verify-account?token=preview",
      })
    ),
    "password-reset.html": await render(
      PasswordResetEmail({
        reset_url:
          "http://localhost:8000/nl/reset-password?token=preview&email=fan@example.com",
      })
    ),
  }

  for (const [name, html] of Object.entries(files)) {
    writeFileSync(path.join(outDir, name), html)
  }

  logger.info(`Wrote email previews to ${outDir}`)
}

import type { MedusaContainer } from "@medusajs/framework/types"
import { ensureOrderLabelLayout } from "../lib/ensure-order-label-layout"

export default async function ensureOrderLabelLayoutJob(
  container: MedusaContainer
) {
  await ensureOrderLabelLayout(container)
}

export const config = {
  name: "ensure-order-label-layout",
  schedule: "*/10 * * * *",
}

import type { ExecArgs } from "@medusajs/framework/types"
import { ensureOrderLabelLayout } from "../lib/ensure-order-label-layout"

export default async function ensureOrderLabelLayoutScript({
  container,
}: ExecArgs) {
  await ensureOrderLabelLayout(container)
}

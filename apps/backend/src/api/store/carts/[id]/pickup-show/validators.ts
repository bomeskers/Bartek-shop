import { z } from "@medusajs/framework/zod"

export const StorePickupShow = z.strictObject({
  shipping_option_id: z.string().min(1),
  show: z
    .strictObject({
      id: z.string().trim().min(1).max(100),
      datetime: z
        .string()
        .max(64)
        .refine((value) => Number.isFinite(Date.parse(value))),
      title: z.string().max(512),
      venue: z.string().max(512),
      city: z.string().max(256),
      country: z.string().max(256),
    })
    .nullable(),
})

export type StorePickupShow = z.infer<typeof StorePickupShow>

import type { MedusaResponse } from "@medusajs/framework/http"
import type { HttpTypes, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type StepEvent = { step: { id: string; definition: { action?: string } } }

// Report durations only, never workflow inputs, cookies or cart identifiers.
export function cartTiming(operation: "create" | "add", scope: MedusaContainer) {
  const start = performance.now()
  const starts = new Map<string, number>()
  const times: Record<string, number> = {}
  const elapsed = (since: number) => Math.round(performance.now() - since)

  return {
    events: {
      onStepBegin({ step }: StepEvent) {
        starts.set(step.id, performance.now())
      },
      onStepSuccess({ step }: StepEvent) {
        const since = starts.get(step.id)
        if (since !== undefined && step.definition.action) {
          times[step.definition.action] = elapsed(since)
        }
      },
    },
    finish(res: MedusaResponse<HttpTypes.StoreCartResponse>, refetchStart: number) {
      times.refetch = elapsed(refetchStart)
      times.total = elapsed(start)
      if (times.total >= 1000) {
        const logger = scope.resolve(ContainerRegistrationKeys.LOGGER)
        logger.info(`Slow cart ${operation} (ms): ${JSON.stringify(times)}`)
      }
      if (process.env.NODE_ENV === "development") {
        res.setHeader(
          "Server-Timing",
          Object.entries(times)
            .map(([key, ms]) => `${key.replace(/[^\w-]/g, "-")};dur=${ms}`)
            .join(", ")
        )
      }
    },
  }
}

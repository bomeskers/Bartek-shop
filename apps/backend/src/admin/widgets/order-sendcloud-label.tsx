import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"


type LabelStatus = {
  can_print: boolean
  has_label: boolean
  tracking_number: string | null
  tracking_url: string | null
}

const OrderSendcloudLabelWidget = ({
  data,
}: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const [status, setStatus] = useState<LabelStatus | null>(null)
  const [loading, setLoading] = useState(false)

  const loadStatus = async () => {
    const response = await fetch(`/admin/orders/${data.id}/sendcloud-label`, {
      credentials: "include",
    })
    if (!response.ok) {
      return
    }
    setStatus((await response.json()) as LabelStatus)
  }

  useEffect(() => {
    void loadStatus()
  }, [data.id])

  if (status && !status.can_print) {
    return <></>
  }

  const printLabel = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/admin/orders/${data.id}/sendcloud-label`, {
        method: "POST",
        credentials: "include",
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(body?.message || "Could not create the shipping label")
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const opened = window.open(url, "_blank")
      if (!opened) {
        const link = document.createElement("a")
        link.href = url
        link.download = `label-${data.display_id ?? data.id}.pdf`
        link.click()
      }
      toast.success(
        response.headers.get("X-Sendcloud-Created") === "true"
          ? "Shipping label created"
          : "Shipping label ready"
      )
      await loadStatus()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not print the label"
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Shipping label</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {status?.has_label
              ? "Reprint the Sendcloud label for this order."
              : "Create and print the Sendcloud label from this order."}
          </Text>
        </div>
        <Button
          size="small"
          onClick={() => void printLabel()}
          isLoading={loading}
          disabled={!status?.can_print || loading}
        >
          Print label
        </Button>
      </div>
      {status?.tracking_number ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Tracking
          </Text>
          {status.tracking_url ? (
            <a
              href={status.tracking_url}
              target="_blank"
              rel="noreferrer"
              className="text-ui-fg-interactive"
            >
              {status.tracking_number}
            </a>
          ) : (
            <Text size="small">{status.tracking_number}</Text>
          )}
        </div>
      ) : null}
    </Container>
  )
}

export const config = defineWidgetConfig({
  id: "order-sendcloud-label",
  zone: "order.details",
})

export default OrderSendcloudLabelWidget

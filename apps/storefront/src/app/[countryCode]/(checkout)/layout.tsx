import CommerceShell from "@modules/layout/components/commerce-shell"
import { Viewport } from "next"

export const viewport: Viewport = {
  themeColor: "#f6f1ea",
  colorScheme: "only light",
}

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <CommerceShell>{children}</CommerceShell>
}

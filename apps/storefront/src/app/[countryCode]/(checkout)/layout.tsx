import CommerceShell from "@modules/layout/components/commerce-shell"
import { Viewport } from "next"

export const viewport: Viewport = {
  viewportFit: "cover",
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

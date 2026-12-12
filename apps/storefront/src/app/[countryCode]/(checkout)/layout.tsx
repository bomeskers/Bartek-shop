import CommerceShell from "@modules/layout/components/commerce-shell"

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <CommerceShell>{children}</CommerceShell>
}

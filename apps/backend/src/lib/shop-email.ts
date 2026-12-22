export const DEFAULT_COUNTRY = "nl"

export const storefrontBaseUrl = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")

export const storefrontPath = (path: string, country = DEFAULT_COUNTRY) => {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${storefrontBaseUrl()}/${country}${normalized}`
}

export const emailLogoUrl = () =>
  `${storefrontBaseUrl()}/media/site/bartek-logo-outline.png`

export const emailLogoDarkUrl = () =>
  `${storefrontBaseUrl()}/media/site/bartek-logo-white.png`

export const adminResetPasswordUrl = (
  backendUrl: string,
  adminPath: string,
  token: string,
  email: string
) => {
  const base = backendUrl.replace(/\/$/, "")
  const path = adminPath.startsWith("/") ? adminPath : `/${adminPath}`
  const params = new URLSearchParams({ token, email })
  return `${base}${path}/reset-password?${params.toString()}`
}

export const formatMoney = (amount: number, currencyCode = "eur") =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: currencyCode.toUpperCase(),
  }).format(amount)

export const emailIdempotencyKey = (kind: string, id: string) => `${kind}-${id}`

export const DEFAULT_ORDER_BCC_EMAIL = "orders@bartekholland.com"

export const orderBccEmail = () => {
  if (process.env.RESEND_ORDER_BCC_EMAIL === "") {
    return null
  }
  const value = (
    process.env.RESEND_ORDER_BCC_EMAIL || DEFAULT_ORDER_BCC_EMAIL
  ).trim()
  return value || null
}

export const orderConfirmationBcc = (to?: string | null) => {
  const bcc = orderBccEmail()
  if (!bcc) {
    return undefined
  }
  if (to && to.trim().toLowerCase() === bcc.toLowerCase()) {
    return undefined
  }
  return [bcc]
}

export const notificationBcc = (
  providerData?: Record<string, unknown> | null
) => {
  const raw = providerData?.bcc
  const values = Array.isArray(raw) ? raw : raw ? [raw] : []
  const bcc = values
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean)
  return bcc.length ? bcc : undefined
}

export const SHIPPED_WITHOUT_TRACKING_AFTER_MS = 24 * 60 * 60 * 1000

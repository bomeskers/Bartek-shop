export const DEFAULT_COUNTRY = "nl"

export const storefrontBaseUrl = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")

export const storefrontPath = (path: string, country = DEFAULT_COUNTRY) => {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${storefrontBaseUrl()}/${country}${normalized}`
}

export const emailLogoUrl = () =>
  `${storefrontBaseUrl()}/media/site/bartek-logo.png`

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

export const SHIPPED_WITHOUT_TRACKING_AFTER_MS = 24 * 60 * 60 * 1000

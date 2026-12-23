export const NEWSLETTER_OPT_IN_KEY = "newsletter_opt_in"

export const NEWSLETTER_OPT_IN_LABEL =
  "Become BARTEK fan and receive some updates from time to time"

export const isNewsletterOptIn = (
  metadata?: Record<string, unknown> | null
) => metadata?.[NEWSLETTER_OPT_IN_KEY] === true

import {
  AbstractNotificationProviderService,
  MedusaError,
} from "@medusajs/framework/utils"
import type {
  Logger,
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types"
import { render } from "@react-email/render"
import { Resend } from "resend"
import type { ReactElement } from "react"
import { notificationBcc } from "../../lib/shop-email"
import { EmailVerificationEmail } from "./emails/email-verification"
import { OrderCanceledEmail } from "./emails/order-canceled"
import { OrderPlacedEmail } from "./emails/order-placed"
import { OrderShippedEmail } from "./emails/order-shipped"
import { PasswordResetEmail } from "./emails/password-reset"

export const EMAIL_TEMPLATES = {
  ORDER_PLACED: "order-placed",
  ORDER_SHIPPED: "order-shipped",
  ORDER_CANCELED: "order-canceled",
  EMAIL_VERIFICATION: "email-verification",
  PASSWORD_RESET: "password-reset",
} as const

type ResendOptions = {
  api_key: string
  from: string
}

type InjectedDependencies = {
  logger: Logger
}

const subjects: Record<string, (data: Record<string, unknown>) => string> = {
  [EMAIL_TEMPLATES.ORDER_PLACED]: (data) => {
    const order = (data.order ?? {}) as { display_id?: string | number }
    return `BARTEK order #${order.display_id ?? ""} confirmed`.trim()
  },
  [EMAIL_TEMPLATES.ORDER_SHIPPED]: (data) =>
    `BARTEK order #${data.display_id ?? ""} has shipped`.trim(),
  [EMAIL_TEMPLATES.ORDER_CANCELED]: (data) => {
    const order = (data.order ?? {}) as { display_id?: string | number }
    return `BARTEK order #${order.display_id ?? ""} cancelled`.trim()
  },
  [EMAIL_TEMPLATES.EMAIL_VERIFICATION]: () => "Verify your BARTEK email",
  [EMAIL_TEMPLATES.PASSWORD_RESET]: () => "Reset your BARTEK password",
}

const renderTemplate = (
  template: string,
  data: Record<string, unknown>
): ReactElement | null => {
  switch (template) {
    case EMAIL_TEMPLATES.ORDER_PLACED:
      return OrderPlacedEmail(data as never)
    case EMAIL_TEMPLATES.ORDER_SHIPPED:
      return OrderShippedEmail(data as never)
    case EMAIL_TEMPLATES.ORDER_CANCELED:
      return OrderCanceledEmail(data as never)
    case EMAIL_TEMPLATES.EMAIL_VERIFICATION:
      return EmailVerificationEmail(data as never)
    case EMAIL_TEMPLATES.PASSWORD_RESET:
      return PasswordResetEmail(data as never)
    default:
      return null
  }
}

class ResendNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "notification-resend"
  private readonly resendClient: Resend
  private readonly options: ResendOptions
  private readonly logger: Logger

  constructor({ logger }: InjectedDependencies, options: ResendOptions) {
    super()
    this.resendClient = new Resend(options.api_key)
    this.options = options
    this.logger = logger
  }

  static validateOptions(options: Record<string, unknown>) {
    if (!options.api_key) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "RESEND_API_KEY is required for the Resend notification provider"
      )
    }
    if (!options.from) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "RESEND_FROM_EMAIL is required for the Resend notification provider"
      )
    }
  }

  async send(
    notification: ProviderSendNotificationDTO
  ): Promise<ProviderSendNotificationResultsDTO> {
    const data = (notification.data ?? {}) as Record<string, unknown>
    const templateName = notification.template || ""
    const template = templateName ? renderTemplate(templateName, data) : null
    const html = template
      ? await render(template)
      : notification.content?.html
    const subject =
      notification.content?.subject ||
      subjects[templateName]?.(data) ||
      "BARTEK"

    if (!html) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `No email content for template ${templateName || "(none)"}`
      )
    }

    const bcc = notificationBcc(notification.provider_data)
    const { data: sent, error } = await this.resendClient.emails.send({
      from: notification.from || this.options.from,
      to: [notification.to],
      ...(bcc ? { bcc } : {}),
      subject,
      html,
    })

    if (error || !sent?.id) {
      const message = error?.message || "unknown error"
      this.logger.error(`Failed to send email with Resend: ${message}`)
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Failed to send email with Resend: ${message}`
      )
    }

    return { id: sent.id }
  }
}

export default ResendNotificationProviderService

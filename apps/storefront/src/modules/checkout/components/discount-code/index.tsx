"use client"

import {
  Badge,
  Input,
  Label,
  Text,
} from "@modules/common/components/ui"
import React from "react"

import { applyPromotions, removePromotions } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import Trash from "@modules/common/icons/trash"
import ErrorMessage from "../error-message"
import { SubmitButton } from "../submit-button"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart
  onApply?: (code: string) => Promise<void>
  onRemove?: (code: string) => Promise<void>
}

const readablePromotionError = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : String(error)
  if (
    !message ||
    /minified react error #441/i.test(message) ||
    /server components render/i.test(message)
  ) {
    return fallback
  }

  return message
}

const promotionValueLabel = (
  promotion: HttpTypes.StoreCartPromotion,
  currencyCode: string
) => {
  const method = promotion.application_method
  if (method?.value === undefined || method?.value === null) {
    return null
  }

  if (method.type === "percentage") {
    return `${method.value}%`
  }

  return convertToLocale({
    amount: +method.value,
    currency_code: method.currency_code || currencyCode,
  })
}

const DiscountCode: React.FC<DiscountCodeProps> = ({
  cart,
  onApply,
  onRemove,
}) => {
  const [isOpen, setIsOpen] = React.useState(false)
  const [codeInput, setCodeInput] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState("")
  const [successMessage, setSuccessMessage] = React.useState("")
  const feedbackRef = React.useRef<HTMLDivElement>(null)

  const { promotions = [] } = cart

  const applyCode = async (code: string) => {
    setErrorMessage("")
    setSuccessMessage("")
    try {
      if (onApply) {
        await onApply(code)
      } else {
        const cart = await applyPromotions([code])
        if (typeof cart === "string") {
          throw new Error(cart)
        }
        notifyCartUpdated({ cart })
      }
      setCodeInput("")
      setSuccessMessage(
        `Promotion code ${code} applied. The discount is shown in your total.`
      )
    } catch (e) {
      setErrorMessage(
        readablePromotionError(e, "The promotion code could not be applied.")
      )
    }
  }

  const removePromotionCode = async (code: string) => {
    setErrorMessage("")
    setSuccessMessage("")
    try {
      if (onRemove) {
        await onRemove(code)
      } else {
        const cart = await removePromotions([code])
        if (typeof cart === "string") {
          throw new Error(cart)
        }
        notifyCartUpdated({ cart })
      }
      setSuccessMessage(`Promotion code ${code} removed.`)
    } catch (e) {
      setErrorMessage(
        readablePromotionError(e, "The promotion code could not be removed.")
      )
    }
  }

  const addPromotionCode = async (formData: FormData) => {
    const raw = formData.get("code")
    const code = typeof raw === "string" ? raw.trim() : codeInput.trim()
    if (!code) {
      setSuccessMessage("")
      setErrorMessage("Enter a promotion code.")
      return
    }

    await applyCode(code)
  }

  React.useEffect(() => {
    if (!errorMessage && !successMessage) {
      return
    }

    feedbackRef.current?.scrollIntoView({ block: "nearest" })
  }, [errorMessage, successMessage])

  return (
    <div className="w-full flex flex-col">
      <div className="txt-medium">
        <form action={(a) => addPromotionCode(a)} className="w-full mb-5">
          <Label className="flex gap-x-1 my-2 items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              type="button"
              className="txt-medium text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              data-testid="add-discount-button"
            >
              Add Promotion Code(s)
            </button>
          </Label>

          {isOpen && (
            <div className="flex w-full items-stretch gap-x-2">
              <div className="flex min-w-0 flex-1">
                <Input
                  className="h-full"
                  id="promotion-input"
                  name="code"
                  type="text"
                  value={codeInput}
                  onChange={(event) => setCodeInput(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="Promo code"
                  autoFocus={false}
                  aria-label="Promotion code"
                  aria-invalid={Boolean(errorMessage)}
                  data-testid="discount-input"
                />
              </div>
              <SubmitButton
                className="shrink-0 self-stretch"
                data-testid="discount-apply-button"
              >
                Apply
              </SubmitButton>
            </div>
          )}
          <div ref={feedbackRef} aria-live="polite">
            <ErrorMessage
              error={errorMessage}
              data-testid="discount-error-message"
            />
            {successMessage && !errorMessage && (
              <p
                className="pt-2 text-small-regular"
                data-testid="discount-success-message"
              >
                {successMessage}
              </p>
            )}
          </div>
        </form>

        {promotions.length > 0 && (
          <div className="w-full flex items-center">
            <div className="flex flex-col w-full">
              <p className="txt-medium mb-2">Promotion(s) applied:</p>

              {promotions.map((promotion) => {
                const valueLabel = promotionValueLabel(
                  promotion,
                  cart.currency_code
                )

                return (
                  <div
                    key={promotion.id}
                    className="flex items-center justify-between w-full max-w-full mb-2"
                    data-testid="discount-row"
                  >
                    <Text className="flex gap-x-1 items-baseline txt-small-plus w-4/5 pr-1">
                      <span className="truncate" data-testid="discount-code">
                        <Badge
                          color={promotion.is_automatic ? "green" : "grey"}
                        >
                          {promotion.code}
                        </Badge>
                        {valueLabel ? ` (${valueLabel})` : ""}
                      </span>
                    </Text>
                    {!promotion.is_automatic && (
                      <button
                        className="flex items-center"
                        onClick={() => {
                          if (!promotion.code) {
                            return
                          }

                          removePromotionCode(promotion.code)
                        }}
                        data-testid="remove-discount-button"
                      >
                        <Trash size={14} />
                        <span className="sr-only">
                          Remove discount code from order
                        </span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DiscountCode

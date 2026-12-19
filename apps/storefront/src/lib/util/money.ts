import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  locale = "en-US",
}: ConvertToLocaleParams) => {
  return currency_code && !isEmpty(currency_code)
    ? new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency_code,
        minimumFractionDigits,
        maximumFractionDigits,
      }).format(amount)
    : amount.toString()
}

export const getAmountInclTax = ({
  amount,
  isTaxInclusive,
  itemSubtotal,
  itemTaxTotal,
}: {
  amount: number
  isTaxInclusive?: boolean | null
  itemSubtotal?: number | null
  itemTaxTotal?: number | null
}) => {
  if (isTaxInclusive || !itemSubtotal) {
    return amount
  }

  return amount * (1 + (itemTaxTotal ?? 0) / itemSubtotal)
}

"use client"

import { trackAddToCart } from "@lib/analytics/ecommerce"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { getPricesForVariant } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useParams, usePathname } from "next/navigation"
import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react"
import ProductPrice from "../product-price"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  children?: ReactNode
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

const getDefaultVariant = (product: HttpTypes.StoreProduct) =>
  product.variants?.find(isVariantInStock) ?? product.variants?.[0]

export default function ProductActions({
  product,
  disabled,
  children,
}: ProductActionsProps) {
  const pathname = usePathname()
  // Preselected on the server so the form posts a valid variant without JavaScript.
  // The page is statically rendered, so `?v_id=` is applied after hydration.
  const [options, setOptions] = useState<Record<string, string | undefined>>(
    () => optionsAsKeymap(getDefaultVariant(product)?.options ?? null) ?? {}
  )
  const [isUrlVariantApplied, setIsUrlVariantApplied] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const countryCode = useParams().countryCode as string

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    const variantId = new URLSearchParams(window.location.search).get("v_id")
    const variant = product.variants?.find((v) => v.id === variantId)
    if (variant) {
      setOptions(optionsAsKeymap(variant.options) ?? {})
    }
    setIsUrlVariantApplied(true)
  }, [product.variants])

  useEffect(() => {
    if (!isUrlVariantApplied) {
      return
    }

    const params = new URLSearchParams(window.location.search)
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    // Native history keeps the URL in sync without a Next.js navigation,
    // which would refetch the product page and look like a reload.
    const query = params.toString()
    window.history.replaceState(
      null,
      "",
      query ? `${pathname}?${query}` : pathname
    )
  }, [pathname, selectedVariant, isValidVariant, isUrlVariantApplied])

  const inStock = useMemo(
    () => isVariantInStock(selectedVariant),
    [selectedVariant]
  )

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return null

    const price = getPricesForVariant(
      selectedVariant as HttpTypes.StoreProductVariant & {
        calculated_price?: {
          calculated_amount: number
          original_amount: number
          calculated_amount_with_tax?: number | null
          original_amount_with_tax?: number | null
          currency_code: string
          calculated_price: { price_list_type: string }
        }
      }
    )
    setAddError(null)
    setIsAdding(true)
    notifyCartUpdated({
      openDropdown: true,
      pending: true,
      optimisticItem: {
        variantId: selectedVariant.id,
        title: product.title ?? selectedVariant.title ?? "Item",
        handle: product.handle,
        thumbnail: product.thumbnail ?? selectedVariant.thumbnail,
        variantTitle: selectedVariant.title,
        quantity: 1,
        unitPrice: price?.calculated_price_number ?? 0,
        currencyCode:
          price?.currency_code ??
          selectedVariant.calculated_price?.currency_code ??
          "eur",
      },
    })

    try {
      const body = new FormData()
      body.set("product_id", product.id)
      body.set("variant_id", selectedVariant.id)
      body.set("quantity", "1")

      const response = await fetch(`/${countryCode}/cart/add`, {
        method: "POST",
        body,
        headers: {
          Accept: "application/json",
        },
      })

      if (!response.ok) {
        throw new Error("Could not add item to cart")
      }

      const { cart } = (await response.json()) as {
        cart: HttpTypes.StoreCart | null
      }
      notifyCartUpdated({ cart, pending: false })
      trackAddToCart(
        {
          item_id: selectedVariant.id,
          item_name: product.title ?? selectedVariant.title ?? "Item",
          item_variant: selectedVariant.title ?? undefined,
          item_brand: "BARTEK",
          price: price?.calculated_price_number,
          quantity: 1,
        },
        price?.currency_code ??
          selectedVariant.calculated_price?.currency_code ??
          "eur"
      )
    } catch {
      notifyCartUpdated({ revert: true, pending: false })
      setAddError("Could not add item to cart")
    } finally {
      setIsAdding(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleAddToCart()
  }

  const hasOptions = (product.variants?.length ?? 0) > 1

  return (
    <form
      method="post"
      action={`/${countryCode}/cart/add`}
      onSubmit={handleSubmit}
      className="product-buy"
      {...{
        toolname: "add_to_cart",
        tooldescription:
          "Add the selected product variant to the shopping cart",
      }}
    >
      <input type="hidden" name="product_id" value={product.id} />
      <input
        type="hidden"
        name="variant_id"
        value={isValidVariant ? selectedVariant?.id ?? "" : ""}
      />
      <input type="hidden" name="quantity" value="1" />
      <div className="product-buy__specs">
        {hasOptions ? (
          (product.options || []).map((option) => (
            <OptionSelect
              key={option.id}
              option={option}
              current={options[option.id]}
              updateOption={setOptionValue}
              title={option.title ?? ""}
              name={`options[${option.id}]`}
              data-testid="product-options"
              disabled={!!disabled || isAdding}
            />
          ))
        ) : (
          <div className="product-option">
            <p className="product-option__label">Price</p>
            <ProductPrice product={product} variant={selectedVariant} hero />
          </div>
        )}
      </div>

      {children}

      <div className="product-buy__checkout">
        {hasOptions && (
          <ProductPrice product={product} variant={selectedVariant} />
        )}

        {selectedVariant && isValidVariant && (
          <p className="product-buy__stock" data-testid="product-availability">
            {inStock ? "In stock" : "Out of stock"}
          </p>
        )}

        <Button
          type="submit"
          disabled={
            !inStock ||
            !selectedVariant ||
            !!disabled ||
            isAdding ||
            !isValidVariant
          }
          variant="primary"
          className="product-buy__button"
          isLoading={isAdding}
          data-testid="add-product-button"
        >
          {!selectedVariant
            ? "Select variant"
            : !inStock || !isValidVariant
            ? "Out of stock"
            : "Add to cart"}
        </Button>
        {addError ? (
          <p className="product-buy__stock" data-testid="add-product-error">
            {addError}
          </p>
        ) : null}
      </div>
    </form>
  )
}

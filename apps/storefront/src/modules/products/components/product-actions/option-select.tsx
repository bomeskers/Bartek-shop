import { HttpTypes } from "@medusajs/types"
import React from "react"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  name: string
  disabled: boolean
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  name,
  "data-testid": dataTestId,
  disabled,
}) => {
  const filteredOptions = (option.values ?? []).map((v) => v.value)

  return (
    <fieldset className="product-option" disabled={disabled}>
      <legend className="product-option__label">{title}</legend>
      {current ? <p className="product-option__value">{current}</p> : null}
      {filteredOptions.length > 1 && (
        <div className="product-option__choices" data-testid={dataTestId}>
          {filteredOptions.map((v) => {
            const id = `${name}-${v}`.replace(/[^A-Za-z0-9_-]/g, "-")
            return (
              <div key={v}>
                <input
                  type="radio"
                  id={id}
                  name={name}
                  value={v}
                  checked={v === current}
                  onChange={() => updateOption(option.id, v)}
                  className="peer sr-only"
                />
                <label
                  htmlFor={id}
                  className="product-option__choice"
                  data-testid="option-button"
                >
                  {v}
                </label>
              </div>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}

export default OptionSelect

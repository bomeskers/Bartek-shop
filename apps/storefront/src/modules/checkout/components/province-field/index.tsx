"use client"

import {
  countryRequiresState,
  isUnitedStates,
  US_STATES,
  usStateSelectValue,
} from "@lib/util/shipping-state"
import Input from "@modules/common/components/input"
import NativeSelect from "@modules/common/components/native-select"

const ProvinceField = ({
  name,
  countryCode,
  value,
  onChange,
  testId,
}: {
  name: string
  countryCode?: string | null
  value: string
  onChange: (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => void
  testId: string
}) => {
  const required = countryRequiresState(countryCode)

  if (isUnitedStates(countryCode)) {
    return (
      <div className="flex flex-col w-full">
        <label
          htmlFor={name}
          className="txt-compact-medium text-ui-fg-subtle mb-1"
        >
          State
          {required && <span className="text-rose-500">*</span>}
        </label>
        <NativeSelect
          id={name}
          name={name}
          autoComplete="address-level1"
          placeholder="State"
          value={usStateSelectValue(value)}
          onChange={onChange}
          required={required}
          data-testid={testId}
        >
          {US_STATES.map((state) => (
            <option key={state.value} value={state.value}>
              {state.label}
            </option>
          ))}
        </NativeSelect>
      </div>
    )
  }

  return (
    <Input
      label="State / Province"
      name={name}
      autoComplete="address-level1"
      value={value}
      onChange={onChange}
      required={required}
      data-testid={testId}
    />
  )
}

export default ProvinceField

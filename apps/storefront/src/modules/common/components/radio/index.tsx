// The surrounding option owns focus, taps and the accessible checked state.
const Radio = ({
  checked,
  "data-testid": dataTestId,
}: {
  checked: boolean
  "data-testid"?: string
}) => {
  return (
    <div
      aria-hidden="true"
      data-state={checked ? "checked" : "unchecked"}
      className="group pointer-events-none relative flex h-5 w-5 shrink-0 items-center justify-center"
      data-testid={dataTestId || "radio-button"}
    >
      <div className="shadow-borders-base bg-ui-bg-base group-data-[state=checked]:bg-ui-bg-interactive group-data-[state=checked]:shadow-borders-interactive flex h-[14px] w-[14px] items-center justify-center rounded-full">
        {checked && (
          <div className="bg-ui-bg-base shadow-details-contrast-on-bg-interactive rounded-full h-1.5 w-1.5" />
        )}
      </div>
    </div>
  )
}

export default Radio

import { clx } from "@modules/common/components/ui"

const Divider = ({ className }: { className?: string }) => (
  <div
    className={clx("my-6 h-px w-full border-b border-gray-200", className)}
  />
)

export default Divider

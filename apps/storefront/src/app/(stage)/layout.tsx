import HeaderActions from "@modules/layout/components/header-actions"

export default function StageLayout(props: { children: React.ReactNode }) {
  return (
    <div className="stage-viewport fixed inset-0 z-40 overflow-hidden bg-black">
      {props.children}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex h-[13vh] min-h-20 items-center justify-end pr-5 sm:pr-8">
        <div className="pointer-events-auto">
          <HeaderActions />
        </div>
      </div>
    </div>
  )
}

"use client"

import { pushPageView } from "@lib/analytics/data-layer"
import { usePathname, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useRef } from "react"

const PageViewTracker = () => {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastPath = useRef<string>("")

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("v_id")
    const query = params.toString()
    const path = query ? `${pathname}?${query}` : pathname

    if (lastPath.current === path) {
      return
    }

    lastPath.current = path
    pushPageView(path)
  }, [pathname, searchParams])

  return null
}

const AnalyticsListener = () => (
  <Suspense fallback={null}>
    <PageViewTracker />
  </Suspense>
)

export default AnalyticsListener

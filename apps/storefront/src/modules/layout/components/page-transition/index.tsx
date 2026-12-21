"use client"

import { usePathname } from "next/navigation"
import { ViewTransition } from "react"

const PageTransition = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname()

  return (
    <ViewTransition
      key={pathname}
      enter="page-in"
      exit="page-out"
      default="none"
    >
      {children}
    </ViewTransition>
  )
}

export default PageTransition

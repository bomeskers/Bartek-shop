"use client"

import { pushDataLayer } from "@lib/analytics/data-layer"
import { AnchorHTMLAttributes, ReactNode } from "react"

type TrackedLinkProps = {
  href: string
  eventName: "ticket_click" | "contact_click" | "outbound_click"
  eventParams?: Record<string, unknown>
  children: ReactNode
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "children">

const TrackedLink = ({
  href,
  eventName,
  eventParams,
  children,
  onClick,
  ...props
}: TrackedLinkProps) => {
  return (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        pushDataLayer({
          event: eventName,
          link_url: href,
          ...eventParams,
        })
        onClick?.(event)
      }}
    >
      {children}
    </a>
  )
}

export default TrackedLink

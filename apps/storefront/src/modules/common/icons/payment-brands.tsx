import React from "react"

import { IconProps } from "types/icon"

const base = {
  width: "20",
  height: "20",
  viewBox: "0 0 24 24",
  xmlns: "http://www.w3.org/2000/svg",
  "aria-hidden": true,
}

const BrandIcon = ({
  size = "20",
  color = "currentColor",
  children,
  ...attributes
}: IconProps & { children: React.ReactNode }) => {
  return (
    <svg {...base} width={size} height={size} fill={color} {...attributes}>
      {children}
    </svg>
  )
}

export const Klarna = (props: IconProps) => {
  return (
    <BrandIcon {...props}>
      <path d="M6 4h3v6.2L14.5 4h3.2L11 11.5 18 20h-3.4L9 13.4V20H6V4z" />
    </BrandIcon>
  )
}

export const WeChat = (props: IconProps) => {
  return (
    <BrandIcon {...props}>
      <path d="M9.1 2.8A6.6 6.6 0 0 0 2.5 9.4c0 2.1 1 4 2.6 5.2l-.8 2.6 2.8-1.4c.6.2 1.3.4 2 .4 3.6 0 6.6-2.6 6.6-5.9S12.7 2.8 9.1 2.8zM6.7 8.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm4.6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
      <path d="M16.4 10.6c-3.1 0-5.6 2.1-5.6 4.7s2.5 4.7 5.6 4.7c.6 0 1.1-.1 1.6-.2l2 .9-.5-1.8c1.1-.9 1.8-2.1 1.8-3.6 0-2.6-2.5-4.7-5.6-4.7zm-1.8 2.3a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6zm3.6 0a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z" />
    </BrandIcon>
  )
}

export const AmazonPay = (props: IconProps) => {
  return (
    <BrandIcon {...props} fill="none">
      <path
        d="M3.2 15.2c2.4 2.2 5.6 3.5 8.8 3.5s6.4-1.3 8.8-3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M16.6 13.4l4.6.6-2.8 3.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BrandIcon>
  )
}

export const MbWay = (props: IconProps) => {
  return (
    <BrandIcon {...props} fill="none">
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.6" />
      <text
        x="12"
        y="15.2"
        textAnchor="middle"
        fontSize="7.2"
        fontWeight="800"
        fill="currentColor"
        fontFamily="Arial, sans-serif"
      >
        MB
      </text>
    </BrandIcon>
  )
}

export const Eps = (props: IconProps) => {
  return (
    <BrandIcon {...props}>
      <text
        x="12"
        y="16"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="currentColor"
        fontFamily="Arial, sans-serif"
      >
        eps
      </text>
    </BrandIcon>
  )
}

export const StripeLink = (props: IconProps) => {
  return (
    <BrandIcon {...props} fill="none">
      <path
        d="M9.2 14.8a4 4 0 0 0 5.7.4l2.2-2.2a4 4 0 0 0-5.6-5.6l-1.3 1.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.8 9.2a4 4 0 0 0-5.7-.4l-2.2 2.2a4 4 0 0 0 5.6 5.6l1.2-1.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </BrandIcon>
  )
}

export const ApplePay = (props: IconProps) => {
  return (
    <BrandIcon {...props}>
      <path d="M16.2 12.7c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.3-.1-2.6.8-3.3.8s-1.7-.8-2.8-.7c-1.4.1-2.8.9-3.5 2.2-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7s1.7.7 2.8.7 1.9-1.1 2.6-2.1c.8-1.2 1.1-2.3 1.2-2.4-.1 0-2.2-.8-2.3-3.5z" />
      <path d="M14.6 6.4c.6-.7 1-1.7.9-2.7-.9.1-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" />
    </BrandIcon>
  )
}

export const GooglePay = (props: IconProps) => {
  return (
    <BrandIcon {...props}>
      <path d="M12 4.2a7.8 7.8 0 1 0 5.3 13.5l-2.1-1.7A5.2 5.2 0 1 1 12 6.8c1.3 0 2.5.5 3.4 1.3l1.9-1.9A7.7 7.7 0 0 0 12 4.2z" />
      <path d="M21 11.2h-8.2v2.5h4.7a4.6 4.6 0 0 1-2 2.6l2.1 1.7a7.6 7.6 0 0 0 2.6-5.7c0-.4 0-.8-.1-1.1z" />
    </BrandIcon>
  )
}

export const Satispay = (props: IconProps) => {
  return (
    <BrandIcon {...props} fill="none">
      <path
        d="M16.2 8.4c0-2-1.7-3.2-4.2-3.2S7.8 6.4 7.8 8.4c0 3.6 8.4 2.2 8.4 6.4 0 2.1-1.8 3.5-4.2 3.5s-4.2-1.4-4.2-3.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </BrandIcon>
  )
}

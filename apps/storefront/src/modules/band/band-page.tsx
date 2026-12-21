import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function BandPage({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="band-page max-w-4xl">
      <h1>{title}</h1>
      <div className="flex flex-col gap-8 max-w-4xl text-base leading-7">{children}</div>
    </div>
  )
}

export function TextLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  const className = "underline"
  if (href.startsWith("/")) {
    return (
      <LocalizedClientLink href={href} className={className}>
        {children}
      </LocalizedClientLink>
    )
  }
  return (
    <a href={href} className={className} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

"use client"

import { resetPassword } from "@lib/data/password"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import ErrorMessage from "@modules/checkout/components/error-message"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

type Props = {
  token: string
  email: string
}

const ResetPassword = ({ token, email }: Props) => {
  const [message, formAction] = useActionState(resetPassword, null)

  if (!token || !email) {
    return (
      <div className="max-w-sm w-full flex flex-col items-center text-center gap-y-4">
        <h1 className="text-large-semi uppercase">Reset password</h1>
        <p>This reset link is invalid or has expired.</p>
        <LocalizedClientLink href="/forgot-password" className="underline">
          Request a new link
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="max-w-sm w-full flex flex-col items-center">
      <h1 className="text-large-semi uppercase mb-6 text-center">
        Reset password
      </h1>
      {message?.state === "success" ? (
        <>
          <p className="text-center text-base-regular text-ui-fg-base mb-6">
            Your password is updated. You can sign in with the new password.
          </p>
          <LocalizedClientLink href="/account" className="underline">
            Sign in
          </LocalizedClientLink>
        </>
      ) : (
        <form className="w-full flex flex-col" action={formAction}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="email" value={email} />
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
          />
          <ErrorMessage error={message?.error} />
          <SubmitButton className="w-full mt-6">Save password</SubmitButton>
        </form>
      )}
    </div>
  )
}

export default ResetPassword

"use client"

import { requestPasswordReset } from "@lib/data/password"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import ErrorMessage from "@modules/checkout/components/error-message"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

const ForgotPassword = () => {
  const [message, formAction] = useActionState(requestPasswordReset, null)

  return (
    <div className="max-w-sm w-full flex flex-col items-center">
      <h1 className="text-large-semi uppercase mb-6 text-center">
        Forgot password
      </h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Enter your email and we will send a reset link if an account exists.
      </p>
      {message?.state === "success" ? (
        <p className="text-center text-base-regular text-ui-fg-base">
          If an account exists for that email, a reset link is on its way.
        </p>
      ) : (
        <form className="w-full flex flex-col" action={formAction}>
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <ErrorMessage error={message?.error} />
          <SubmitButton className="w-full mt-6">Send reset link</SubmitButton>
        </form>
      )}
      <LocalizedClientLink href="/account" className="underline mt-6">
        Back to sign in
      </LocalizedClientLink>
    </div>
  )
}

export default ForgotPassword

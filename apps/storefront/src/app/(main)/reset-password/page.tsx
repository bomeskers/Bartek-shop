import { Metadata } from "next"
import ResetPassword from "@modules/account/components/reset-password"

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new BARTEK password.",
}

type Props = {
  searchParams: Promise<{ token?: string; email?: string }>
}

export default async function ResetPasswordPage(props: Props) {
  const searchParams = await props.searchParams

  return (
    <div className="w-full flex justify-center px-8 py-12">
      <ResetPassword
        token={searchParams.token || ""}
        email={searchParams.email || ""}
      />
    </div>
  )
}

import React from "react"

import CommerceShell from "@modules/layout/components/commerce-shell"

import AccountNav from "../components/account-nav"
import { HttpTypes } from "@medusajs/types"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = ({
  customer,
  children,
}) => {
  return (
    <CommerceShell>
      {customer ? (
        <div
          className="grid grid-cols-1 small:grid-cols-[14rem_minmax(0,1fr)] gap-x-12 gap-y-10"
          data-testid="account-page"
        >
          <div>
            <AccountNav customer={customer} />
          </div>
          <div className="flex-1">{children}</div>
        </div>
      ) : (
        <div className="account-login" data-testid="account-page">
          {children}
        </div>
      )}
    </CommerceShell>
  )
}

export default AccountLayout

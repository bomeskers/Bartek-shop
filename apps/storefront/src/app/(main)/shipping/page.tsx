import { Metadata } from "next"

import { getStorePolicies } from "@lib/data/store-policies"
import { convertToLocale } from "@lib/util/money"
import {
  PoliciesUnavailable,
  PolicyPage,
  ShippingSummary,
} from "@modules/policies/templates"

export const dynamic = "force-static"
export const revalidate = 60

export const metadata: Metadata = {
  title: "Shipping information",
  description: "Shipping rates are shown at checkout. Delivery times are listed here.",
}

export default async function ShippingPage() {
  const { regions, currencyCode } = await getStorePolicies()

  return (
    <PolicyPage title="Shipping information">
      {regions.length ? (
        <>
          <p>
            Shipping is grouped into three zones. Choose your country at
            checkout to see the rate for your order.
          </p>
          {regions.map((region) => (
            <section key={region.id} className="flex flex-col gap-3">
              <h2 className="text-xl-semi">{region.name}</h2>
              <p>
                Fixed rate:{" "}
                {convertToLocale({
                  amount: region.policies.shippingRate,
                  currency_code: currencyCode,
                })}
              </p>
              <ShippingSummary
                policies={region.policies}
                currencyCode={currencyCode}
              />
            </section>
          ))}
          <p>
            Pick up at show is free. Choose an upcoming live show at checkout
            and collect your order there.
          </p>
          <p className="text-ui-fg-subtle">
            Available shipping methods and final costs are shown at checkout.
          </p>
        </>
      ) : (
        <PoliciesUnavailable />
      )}
    </PolicyPage>
  )
}

"use server"

import { sdk } from "@lib/config"
import { DEFAULT_COUNTRY_CODE } from "@lib/util/site"
import { HttpTypes } from "@medusajs/types"
import { getCacheOptions } from "./cookies"

export const listRegions = async () => {
  const next = {
    ...(await getCacheOptions("regions")),
  }

  return await sdk.client
    .fetch<{ regions: HttpTypes.StoreRegion[] }>(`/store/regions`, {
      method: "GET",
      next,
      cache: "force-cache",
    })
    .then(({ regions }) => regions)
}

export const retrieveRegion = async (id: string) => {
  const next = {
    ...(await getCacheOptions(["regions", id].join("-"))),
  }

  return await sdk.client
    .fetch<{ region: HttpTypes.StoreRegion }>(`/store/regions/${id}`, {
      method: "GET",
      next,
      cache: "force-cache",
    })
    .then(({ region }) => region)
}

const regionMap = new Map<string, HttpTypes.StoreRegion>()

export const getRegion = async (countryCode: string) => {
  if (regionMap.has(countryCode)) {
    return regionMap.get(countryCode)
  }

  const regions = await listRegions()

  if (!regions) {
    return null
  }

  regions.forEach((region) => {
    region.countries?.forEach((c) => {
      regionMap.set(c?.iso_2 ?? "", region)
    })
  })

  const region = countryCode
    ? regionMap.get(countryCode)
    : regionMap.get(DEFAULT_COUNTRY_CODE)

  return region
}

export const getDefaultRegion = async () => getRegion(DEFAULT_COUNTRY_CODE)

export const listStoreCountries = async () => {
  const regions = await listRegions()

  return regions
    .flatMap((region) => region.countries ?? [])
    .filter((country) => country.iso_2)
    .sort((a, b) =>
      (a.display_name ?? a.iso_2 ?? "").localeCompare(
        b.display_name ?? b.iso_2 ?? ""
      )
    )
}

import { sdk } from "@lib/config"
import { listRegions } from "@lib/data/regions"
import {
  DEFAULT_COUNTRY_CODE,
  getSiteOrigin,
  listCountryCodes,
} from "@lib/util/site"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

const STATIC_PATHS = [
  "",
  "/store",
  "/shipping",
  "/returns",
  "/terms",
  "/privacy",
  "/contact",
]
const PAGE_SIZE = 200

type Page<T> = { items: T[]; count: number }

async function listAll<T>(fetchPage: (offset: number) => Promise<Page<T>>) {
  const all: T[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { items, count } = await fetchPage(offset)
    all.push(...items)
    if (offset + PAGE_SIZE >= count || !items.length) {
      return all
    }
  }
}

type Entry = { handle?: string | null; updated_at?: string | Date | null }

type Catalog = {
  regions: { countries?: { iso_2?: string | null }[] | null }[]
  products: Entry[]
  categories: Entry[]
  collections: Entry[]
}

const emptyCatalog = (): Catalog => ({
  regions: [],
  products: [],
  categories: [],
  collections: [],
})

async function loadCatalog(): Promise<Catalog> {
  const query = { fields: "handle,updated_at", limit: PAGE_SIZE }

  try {
    const [regions, products, categories, collections] = await Promise.all([
      listRegions(),
      listAll<Entry>((offset) =>
        sdk.store.product
          .list({ ...query, offset })
          .then((res) => ({ items: res.products, count: res.count }))
      ),
      listAll<Entry>((offset) =>
        sdk.store.category
          .list({ ...query, offset })
          .then((res) => ({ items: res.product_categories, count: res.count }))
      ),
      listAll<Entry>((offset) =>
        sdk.store.collection
          .list({ ...query, offset })
          .then((res) => ({ items: res.collections, count: res.count }))
      ),
    ])

    return { regions, products, categories, collections }
  } catch {
    return emptyCatalog()
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, catalog] = await Promise.all([getSiteOrigin(), loadCatalog()])
  const { regions, products, categories, collections } = catalog
  const countryCodes = listCountryCodes(regions)
  const codes = countryCodes.length ? countryCodes : [DEFAULT_COUNTRY_CODE]

  const toEntries = (base: string, prefix: string, items: Entry[]) =>
    items
      .filter((item) => item.handle)
      .map((item) => ({
        url: `${base}/${prefix}/${item.handle}`,
        lastModified: item.updated_at ? new Date(item.updated_at) : undefined,
      }))

  return codes.flatMap((countryCode) => {
    const base = `${origin}/${countryCode}`
    return [
      ...STATIC_PATHS.map((path) => ({ url: `${base}${path}` })),
      ...toEntries(base, "products", products),
      ...toEntries(base, "categories", categories),
      ...toEntries(base, "collections", collections),
    ]
  })
}

import { sdk } from "@lib/config"
import { getSiteOrigin } from "@lib/util/site"
import type { MetadataRoute } from "next"

export const dynamic = "force-dynamic"

const STATIC_PATHS = [
  "",
  "/merch",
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
  products: Entry[]
  categories: Entry[]
  collections: Entry[]
}

const emptyCatalog = (): Catalog => ({
  products: [],
  categories: [],
  collections: [],
})

async function loadCatalog(): Promise<Catalog> {
  const query = { fields: "handle,updated_at", limit: PAGE_SIZE }

  try {
    const [products, categories, collections] = await Promise.all([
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

    return { products, categories, collections }
  } catch {
    return emptyCatalog()
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, catalog] = await Promise.all([getSiteOrigin(), loadCatalog()])
  const { products, categories, collections } = catalog

  const toEntries = (prefix: string, items: Entry[]) =>
    items
      .filter((item) => item.handle)
      .map((item) => ({
        url: `${origin}/${prefix}/${item.handle}`,
        lastModified: item.updated_at ? new Date(item.updated_at) : undefined,
      }))

  return [
    ...STATIC_PATHS.map((path) => ({ url: `${origin}${path || "/"}` })),
    ...toEntries("products", products),
    ...toEntries("categories", categories),
    ...toEntries("collections", collections),
  ]
}

import { listProducts } from "@lib/data/products"
import { getDefaultRegion } from "@lib/data/regions"
import { renderProductMarkdown } from "@lib/util/product-markdown"
import { DEFAULT_COUNTRY_CODE, getRequestOrigin } from "@lib/util/site"

const HEADERS = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600",
  Vary: "Accept",
}

/** Served for `<product-url>.md` and `Accept: text/markdown` via rewrites in next.config.js. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> }
) {
  const { handle } = await params
  const region = await getDefaultRegion()
  const product = region
    ? await listProducts({
        countryCode: DEFAULT_COUNTRY_CODE,
        queryParams: { handle },
      })
        .then(({ response }) => response.products[0])
        .catch(() => undefined)
    : undefined

  if (!region || !product) {
    return new Response("# Product not found\n", { status: 404, headers: HEADERS })
  }

  return new Response(
    renderProductMarkdown({
      product,
      region,
      origin: getRequestOrigin(request),
    }),
    { headers: HEADERS }
  )
}

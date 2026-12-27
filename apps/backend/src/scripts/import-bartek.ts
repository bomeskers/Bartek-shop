/**
 * One-time, idempotent import of the BARTEK catalog from the public
 * WooCommerce Store API, plus regions and shipping zones.
 *
 *   pnpm --filter @dtc/backend seed
 *
 * Product photos live in the storefront at public/media/products.
 * When S3_BUCKET is set, the same files are also uploaded to Supabase Storage.
 */
import type {
  CreateProductWorkflowInputDTO,
  ExecArgs,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { ensurePickupAtShow } from "../lib/ensure-pickup-at-show"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import {
  PRODUCT_SHIPPING,
  STOCK_LOCATION_ADDRESS,
} from "../lib/product-shipping"
import fs from "fs"
import path from "path"

const WC_PRODUCTS =
  "https://bartekholland.com/wp-json/wc/store/v1/products?per_page=100"

const EU = [
  "at",
  "be",
  "bg",
  "hr",
  "cy",
  "cz",
  "dk",
  "ee",
  "fi",
  "fr",
  "de",
  "gr",
  "hu",
  "ie",
  "it",
  "lv",
  "lt",
  "lu",
  "mt",
  "nl",
  "pl",
  "pt",
  "ro",
  "sk",
  "si",
  "es",
  "se",
]

const WORLD = [
  "gb",
  "no",
  "ch",
  "is",
  "us",
  "ca",
  "au",
  "nz",
  "jp",
  "br",
  "mx",
  "kr",
  "sg",
  "za",
  "tr",
]

const LOCAL_IMAGES: Record<string, string[]> = {
  "bartek-sunken-eyes-summertime-7-vinyl": ["sunken-eyes.jpg"],
  "bartek-t-shirt-copy": ["tshirt-white.png"],
  "bartek-t-shirt": ["tshirt-black.png"],
  "bartek-lighter": ["lighter.png"],
  "bartek-bartek-12-vinyl": ["vinyl-12.jpg"],
  "beach-ep-cassette": ["cassette-1.jpg", "cassette-2.jpg", "cassette-3.jpg"],
}

const IN_STOCK_QTY = 25

type WcProduct = {
  name: string
  slug: string
  sku: string
  description: string
  prices: { price: string }
  categories: { name: string; slug: string }[]
  images: { src: string }[]
  attributes: {
    name: string
    has_variations: boolean
    terms: { name: string }[]
  }[]
  is_in_stock: boolean
  is_on_backorder: boolean
}

const decodeText = (value: string) =>
  value
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()

const mediaDir = path.resolve(
  process.cwd(),
  "../storefront/public/media/products"
)

const storefrontBase = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")

const imageUrls = async (
  container: ExecArgs["container"],
  slug: string
): Promise<{ url: string }[]> => {
  const files = LOCAL_IMAGES[slug] || []
  const urls: { url: string }[] = []

  for (const filename of files) {
    const filePath = path.join(mediaDir, filename)
    if (!fs.existsSync(filePath)) {
      continue
    }

    if (process.env.S3_BUCKET) {
      const file = container.resolve(Modules.FILE)
      const created = await file.createFiles({
        filename: `bartek/${filename}`,
        mimeType: filename.endsWith(".png") ? "image/png" : "image/jpeg",
        content: fs.readFileSync(filePath).toString("binary"),
        access: "public",
      })
      const uploaded = Array.isArray(created) ? created[0] : created
      if (uploaded?.url) {
        urls.push({ url: uploaded.url })
        continue
      }
    }

    urls.push({ url: `${storefrontBase()}/media/products/${filename}` })
  }

  return urls
}

const policies = (shippingRate: number) => ({
  ...DEFAULT_REGION_STORE_POLICIES,
  shipping_rate: shippingRate,
  handling_days_min: 1,
  handling_days_max: 3,
})

export default async function importBartek({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const stripeProviders = process.env.STRIPE_API_KEY
    ? ["pp_stripe_stripe"]
    : []
  const paymentProviders = ["pp_system_default", ...stripeProviders]

  const { data: existingStores } = await query.graph({
    entity: "store",
    fields: ["id", "name"],
  })

  let salesChannelId: string
  const { data: channels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const existingChannel = channels.find((channel) => channel.name === "BARTEK Webshop")

  if (existingChannel) {
    salesChannelId = existingChannel.id
  } else {
    const {
      result: [channel],
    } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: "BARTEK Webshop",
            description: "bartekholland.com",
          },
        ],
      },
    })
    salesChannelId = channel.id
  }

  const { data: apiKeys } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "token"],
  })
  const existingKey = apiKeys.find((key) => key.title === "BARTEK Storefront")
  let publishableId = existingKey?.id
  let publishableToken = existingKey?.token

  if (!publishableId) {
    const {
      result: [created],
    } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "BARTEK Storefront",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    })
    if (!created) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Publishable API key was not created"
      )
    }
    publishableId = created.id
    publishableToken = created.token
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: { id: created.id, add: [salesChannelId] },
    })
  }

  if (publishableToken) {
    const envPath = path.resolve(process.cwd(), "../storefront/.env.local")
    if (fs.existsSync(envPath)) {
      const current = fs.readFileSync(envPath, "utf8")
      const next = current.match(/^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*$/m)
        ? current.replace(
            /^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*$/m,
            `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${publishableToken}`
          )
        : `${current}\nNEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${publishableToken}\n`
      fs.writeFileSync(envPath, next)
    }
    logger.info(`Publishable API key: ${publishableToken}`)
  }

  if (!existingStores.length) {
    await createStoresWorkflow(container).run({
      input: {
        stores: [
          {
            name: "BARTEK",
            supported_currencies: [{ currency_code: "eur", is_default: true }],
            default_sales_channel_id: salesChannelId,
          },
        ],
      },
    })
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name"],
  })

  const regionPlan = [
    {
      name: "Nederland",
      countries: ["nl"],
      shippingRate: 4.95,
    },
    {
      name: "Europa",
      countries: EU.filter((code) => code !== "nl"),
      shippingRate: 9.95,
    },
    {
      name: "Wereld",
      countries: WORLD,
      shippingRate: 14.95,
    },
  ]

  const regionIds = new Map<string, string>()
  const missingRegions = regionPlan.filter(
    (region) => !regions.some((existing) => existing.name === region.name)
  )

  if (missingRegions.length) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: missingRegions.map((region) => ({
          name: region.name,
          currency_code: "eur",
          countries: region.countries,
          payment_providers: paymentProviders,
          metadata: policies(region.shippingRate),
        })),
      },
    })
    for (const region of result) {
      regionIds.set(region.name, region.id)
    }
  }

  for (const region of regions) {
    regionIds.set(region.name, region.id)
  }

  const taxed = new Set(
    (
      await query.graph({
        entity: "tax_region",
        fields: ["country_code"],
      })
    ).data.map((region) => region.country_code)
  )
  const taxCountries = [...EU, ...WORLD].filter((code) => !taxed.has(code))
  if (taxCountries.length) {
    await createTaxRegionsWorkflow(container).run({
      input: taxCountries.map((country_code) => ({
        country_code,
        provider_id: "tp_system",
      })),
    })
  }

  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  let stockLocationId = locations.find(
    (location) => location.name === "Amsterdam"
  )?.id

  if (!stockLocationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: "Amsterdam",
            address: STOCK_LOCATION_ADDRESS,
          },
        ],
      },
    })
    const createdLocation = result[0]
    if (!createdLocation) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Stock location was not created"
      )
    }
    stockLocationId = createdLocation.id
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })
    if (process.env.SENDCLOUD_API_KEY && process.env.SENDCLOUD_API_SECRET) {
      await link.create({
        [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
        [Modules.FULFILLMENT]: {
          fulfillment_provider_id:
            "sendcloud-fulfillment_sendcloud-fulfillment",
        },
      })
    }
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: stockLocationId, add: [salesChannelId] },
    })
  }

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name"],
  })

  if (!shippingOptions.some((option) => option.name === "Verzending Nederland")) {
    const { data: profiles } = await query.graph({
      entity: "shipping_profile",
      fields: ["id"],
    })
    let shippingProfileId = profiles[0]?.id
    if (!shippingProfileId) {
      const createdProfiles = await fulfillment.createShippingProfiles({
        name: "Default Shipping Profile",
        type: "default",
      })
      const createdProfile = Array.isArray(createdProfiles)
        ? createdProfiles[0]
        : createdProfiles
      if (!createdProfile?.id) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          "Shipping profile was not created"
        )
      }
      shippingProfileId = createdProfile.id
    }
    const zones = [
      {
        name: "Nederland",
        countries: ["nl"],
        price: 4.95,
        label: "Verzending binnen Nederland",
      },
      {
        name: "Europa",
        countries: EU.filter((code) => code !== "nl"),
        price: 9.95,
        label: "Verzending binnen Europa",
      },
      {
        name: "Wereld",
        countries: WORLD,
        price: 14.95,
        label: "Verzending buiten Europa",
      },
    ]

    const fulfillmentSet = await fulfillment.createFulfillmentSets({
      name: "BARTEK verzending",
      type: "shipping",
      service_zones: zones.map((zone) => ({
        name: zone.name,
        geo_zones: zone.countries.map((country_code) => ({
          country_code,
          type: "country" as const,
        })),
      })),
    })

    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    })

    await createShippingOptionsWorkflow(container).run({
      input: zones.map((zone) => {
        const serviceZone = fulfillmentSet.service_zones.find(
          (candidate) => candidate.name === zone.name
        )
        if (!serviceZone) {
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            `Service zone ${zone.name} was not created`
          )
        }
        const regionId = regionIds.get(zone.name)
        const prices: (
          | { currency_code: string; amount: number }
          | { region_id: string; amount: number }
        )[] = [{ currency_code: "eur", amount: zone.price }]
        if (regionId) {
          prices.push({ region_id: regionId, amount: zone.price })
        }

        return {
          name: `Verzending ${zone.name}`,
          price_type: "flat" as const,
          provider_id: "manual_manual",
          service_zone_id: serviceZone.id,
          shipping_profile_id: shippingProfileId,
          type: {
            label: zone.label,
            description: "Tarief is aan te passen in Medusa Admin.",
            code: zone.name.toLowerCase(),
          },
          prices,
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq" as const,
            },
            { attribute: "is_return", value: "false", operator: "eq" as const },
          ],
        }
      }),
    })
  }

  await ensurePickupAtShow(container, logger)

  const response = await fetch(WC_PRODUCTS)
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `WooCommerce returned ${response.status}`
    )
  }
  const wcProducts = (await response.json()) as WcProduct[]

  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })
  const existingHandles = new Set(existingProducts.map((product) => product.handle))
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const shippingProfileId = shippingProfiles[0]?.id

  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name"],
  })
  const categories: { id: string; name: string }[] = existingCategories.flatMap(
    (category) =>
      category.id && category.name
        ? [{ id: category.id, name: category.name }]
        : []
  )
  const categoryNames = ["Music", "Clothing", "Essentials"]
  const missingCategories = categoryNames.filter(
    (name) => !categories.some((category) => category.name === name)
  )
  if (missingCategories.length) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((name) => ({
          name,
          is_active: true,
        })),
      },
    })
    for (const category of result) {
      if (category.id && category.name) {
        categories.push({ id: category.id, name: category.name })
      }
    }
  }
  const categoryId = (name: string) =>
    categories.find((category) => category.name === name)?.id

  const categoryFor = (product: WcProduct) => {
    const slug = product.categories[0]?.slug
    if (slug === "clothing") {
      return categoryId("Clothing")
    }
    if (slug === "essentials") {
      return categoryId("Essentials")
    }
    return categoryId("Music")
  }

  const products: CreateProductWorkflowInputDTO[] = []
  const stockBySku = new Map<string, number>()

  for (const product of wcProducts) {
    if (existingHandles.has(product.slug)) {
      logger.info(`Product ${product.slug} already exists`)
      continue
    }

    const images = await imageUrls(container, product.slug)
    const quantity = product.is_in_stock ? IN_STOCK_QTY : 0
    const optionAttributes = product.attributes.filter((attribute) => attribute.has_variations)
    const options = optionAttributes.length
      ? optionAttributes.map((attribute) => ({
          title: attribute.name,
          values: [...new Set(attribute.terms.map((term) => term.name))],
        }))
      : [{ title: "Type", values: ["Standard"] }]

    const variantOptions = optionAttributes.length
      ? optionAttributes.reduce<Record<string, string>[]>((rows, attribute) => {
          const next: Record<string, string>[] = []
          for (const row of rows.length ? rows : [{}]) {
            for (const term of attribute.terms) {
              next.push({ ...row, [attribute.name]: term.name })
            }
          }
          return next
        }, [])
      : [{ Type: "Standard" }]

    const builtVariants = variantOptions.map((optionsForVariant, index) => {
      const sku = optionAttributes.length
        ? `${product.sku || product.slug}-${index + 1}`
        : product.sku || product.slug
      stockBySku.set(sku, quantity)
      return {
        title: optionAttributes.length
          ? Object.values(optionsForVariant).join(" / ")
          : decodeText(product.name),
        sku,
        options: optionsForVariant,
        manage_inventory: true,
        allow_backorder: product.is_on_backorder,
        weight: PRODUCT_SHIPPING[product.slug]?.weight,
        origin_country: PRODUCT_SHIPPING[product.slug]?.origin_country,
        hs_code: PRODUCT_SHIPPING[product.slug]?.hs_code,
        prices: [
          {
            amount: Number(product.prices.price) / 100,
            currency_code: "eur",
          },
        ],
      }
    })

    const categoryIdForProduct = categoryFor(product)
    products.push({
      title: decodeText(product.name),
      handle: product.slug,
      description: decodeText(product.description),
      status: ProductStatus.PUBLISHED,
      category_ids: categoryIdForProduct ? [categoryIdForProduct] : [],
      images,
      thumbnail: images[0]?.url ?? null,
      options: options.length ? options : undefined,
      variants: builtVariants,
      sales_channels: [{ id: salesChannelId }],
      weight: PRODUCT_SHIPPING[product.slug]?.weight,
      origin_country: PRODUCT_SHIPPING[product.slug]?.origin_country,
      hs_code: PRODUCT_SHIPPING[product.slug]?.hs_code,
      shipping_profile_id: shippingProfileId,
    })
  }

  if (products.length) {
    await createProductsWorkflow(container).run({
      input: { products },
    })
  }

  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku"],
  })
  const { data: levels } = await query.graph({
    entity: "inventory_level",
    fields: ["id", "inventory_item_id"],
  })
  const leveled = new Set(levels.map((level) => level.inventory_item_id))
  const inventoryLevels = inventoryItems.flatMap((item) => {
    const sku = item.sku
    if (!sku || !stockBySku.has(sku) || leveled.has(item.id)) {
      return []
    }
    return [
      {
        location_id: stockLocationId,
        inventory_item_id: item.id,
        stocked_quantity: stockBySku.get(sku) ?? 0,
      },
    ]
  })

  if (inventoryLevels.length) {
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: inventoryLevels },
    })
  }

  logger.info("BARTEK catalog import finished")
}

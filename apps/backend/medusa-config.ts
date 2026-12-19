import { createRequire } from "module"
import { loadEnv, defineConfig } from "@medusajs/framework/utils"

const requireFromDashboard = createRequire(
  require.resolve("@medusajs/dashboard/package.json")
)
const rocketLaunchIcon = requireFromDashboard.resolve(
  "@medusajs/icons/dist/esm/components/rocket-launch.js"
)

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const redisUrl = process.env.REDIS_URL
const stripeKey = process.env.STRIPE_API_KEY
const s3Bucket = process.env.S3_BUCKET
const sendcloudKey = process.env.SENDCLOUD_API_KEY
const sendcloudSecret = process.env.SENDCLOUD_API_SECRET

const redisModules = redisUrl
  ? [
      {
        resolve: "@medusajs/medusa/caching",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/caching-redis",
              id: "caching-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
      {
        resolve: "@medusajs/medusa/event-bus-redis",
        options: { redisUrl },
      },
      {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: {
          redis: { redisUrl },
        },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/locking-redis",
              id: "locking-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
    ]
  : []

const paymentModule = stripeKey
  ? [
      {
        resolve: "@medusajs/medusa/payment",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/payment-stripe",
              id: "stripe",
              options: {
                apiKey: stripeKey,
                webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
                capture: true,
                automaticPaymentMethods: true,
              },
            },
          ],
        },
      },
    ]
  : []

const sendcloudPlugins = sendcloudKey && sendcloudSecret
  ? [
      {
        resolve: "@saphes/medusa-sendcloud-plugin",
        options: {
          apiKey: sendcloudKey,
          apiSecret: sendcloudSecret,
          baseUrl:
            process.env.SENDCLOUD_BASE_URL ||
            "https://panel.sendcloud.sc/api/v2",
          partnerId: process.env.SENDCLOUD_PARTNER_ID,
          defaultCountry: process.env.SENDCLOUD_DEFAULT_COUNTRY || "NL",
        },
      },
    ]
  : []

const fulfillmentModule = sendcloudKey && sendcloudSecret
  ? [
      {
        resolve: "@medusajs/medusa/fulfillment",
        dependencies: ["product", "query"],
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/fulfillment-manual",
              id: "manual",
              options: {},
            },
            {
              resolve: "./src/modules/sendcloud-fulfillment",
              id: "sendcloud-fulfillment",
              options: {
                apiKey: sendcloudKey,
                apiSecret: sendcloudSecret,
                baseUrl:
                  process.env.SENDCLOUD_BASE_URL ||
                  "https://panel.sendcloud.sc/api/v2",
                partnerId: process.env.SENDCLOUD_PARTNER_ID,
                defaultCountry: process.env.SENDCLOUD_DEFAULT_COUNTRY || "NL",
              },
            },
          ],
        },
      },
    ]
  : []

const fileModule = s3Bucket
  ? [
      {
        resolve: "@medusajs/medusa/file",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/file-s3",
              id: "s3",
              options: {
                file_url: process.env.S3_FILE_URL,
                access_key_id: process.env.S3_ACCESS_KEY_ID,
                secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
                region: process.env.S3_REGION,
                bucket: s3Bucket,
                endpoint: process.env.S3_ENDPOINT,
                additional_client_config: {
                  forcePathStyle: true,
                },
                // Supabase Storage rejects ACL headers.
                acl: false,
              },
            },
          ],
        },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl,
    workerMode: (process.env.MEDUSA_WORKER_MODE || "shared") as
      | "shared"
      | "worker"
      | "server",
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL,
    vite: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        alias: {
          ...(config.resolve?.alias ?? {}),
          "@medusajs/icons/dist/components/rocket-launch": rocketLaunchIcon,
        },
      },
    }),
  },
  plugins: [...sendcloudPlugins],
  modules: [
    ...redisModules,
    ...paymentModule,
    ...fileModule,
    ...fulfillmentModule,
  ],
})

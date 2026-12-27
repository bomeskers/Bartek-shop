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
const resendKey = process.env.RESEND_API_KEY
const resendFrom = process.env.RESEND_FROM_EMAIL
const mailchimpKey = process.env.MAILCHIMP_API_KEY
const mailchimpAudienceId = process.env.MAILCHIMP_AUDIENCE_ID

if (process.env.NODE_ENV === "production" && !resendKey) {
  console.error(
    "RESEND_API_KEY is missing. Shop emails will not be sent until it is set."
  )
}

if (
  process.env.NODE_ENV === "production" &&
  (!mailchimpKey || !mailchimpAudienceId)
) {
  console.error(
    "MAILCHIMP_API_KEY or MAILCHIMP_AUDIENCE_ID is missing. Newsletter opt-ins will not sync until they are set."
  )
}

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

const notificationModule = [
  {
    resolve: "@medusajs/medusa/notification",
    options: {
      providers: [
        ...(resendKey
          ? [
              {
                resolve: "./src/modules/resend",
                id: "resend",
                options: {
                  channels: ["email"],
                  api_key: resendKey,
                  from: resendFrom || "BARTEK <beth.t@example.com>",
                },
              },
            ]
          : [
              {
                resolve: "@medusajs/medusa/notification-local",
                id: "local-email",
                options: {
                  channels: ["email"],
                },
              },
            ]),
        {
          resolve: "@medusajs/medusa/notification-local",
          id: "local",
          options: {
            channels: ["feed"],
          },
        },
      ],
    },
  },
]

const mailchimpModule =
  mailchimpKey && mailchimpAudienceId
    ? [
        {
          resolve: "./src/modules/mailchimp",
          options: {
            api_key: mailchimpKey,
            audience_id: mailchimpAudienceId,
          },
        },
      ]
    : []

const backendUrl = (
  process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
).replace(/\/$/, "")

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
  : [
      {
        resolve: "@medusajs/medusa/file",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/file-local",
              id: "local",
              options: {
                // Default is localhost, which breaks admin and storefront
                // image URLs on the deployed backend.
                backend_url: `${backendUrl}/static`,
              },
            },
          ],
        },
      },
    ]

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
      authVerificationsPerActor: {
        customer: [
          {
            entity_type: "email",
            auth_provider: "emailpass",
          },
        ],
      },
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL,
    storefrontUrl: process.env.STOREFRONT_URL,
    vite: () => ({
      resolve: {
        alias: {
          "@medusajs/icons/dist/components/rocket-launch": rocketLaunchIcon,
        },
      },
    }),
  },
  plugins: [...sendcloudPlugins],
  modules: [
    ...redisModules,
    ...paymentModule,
    ...notificationModule,
    ...fileModule,
    ...fulfillmentModule,
    ...mailchimpModule,
  ],
})

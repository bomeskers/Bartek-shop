# BARTEK

Medusa shop for BARTEK. The Next.js storefront, Medusa server and worker run on Railway. Stripe takes cards, iDEAL and Bancontact. Supabase PostgreSQL is the database. Railway Redis carries events, workflows, locks and cache. Product uploads from the admin go to Supabase Storage when the S3 variables are set.

## Local

```bash
docker compose up -d
pnpm --filter @dtc/backend exec medusa db:migrate
pnpm --filter @dtc/backend seed
pnpm --filter @dtc/backend dev
pnpm --filter @dtc/storefront dev
```

The storefront is at http://localhost:8000 and the admin at http://localhost:9000/app. The seed writes the publishable key into `apps/storefront/.env.local`.

Create an admin user:

```bash
pnpm --filter @dtc/backend exec medusa user -e admin@bartekholland.com -p change-me
```

## Railway

Three services from this repository, plus a Railway Redis plugin. Supabase is external.

| Service | Config file | Notes |
| --- | --- | --- |
| medusa-server | `railway.server.toml` | Public. Runs migrations, then `medusa start`. |
| medusa-worker | `railway.worker.toml` | No public domain. `MEDUSA_WORKER_MODE=worker`, `DISABLE_MEDUSA_ADMIN=true`. |
| storefront | `railway.storefront.toml` | Public Next.js app. |
| redis | Railway plugin | `REDIS_URL` on both Medusa services. Add `?family=0` if the connection hangs on IPv6. |

Copy variables from `apps/backend/.env.template` and `apps/storefront/.env.template`. `DATABASE_URL` is the Supabase session pooler on port 5432. `STORE_CORS`, `AUTH_CORS` and `ADMIN_CORS` include the storefront origin. Stripe webhooks:

- `{backend}/hooks/payment/stripe_stripe`
- `{backend}/hooks/payment/stripe-ideal_stripe`
- `{backend}/hooks/payment/stripe-bancontact_stripe`

Shipping prices (Nederland €4.95, Europa €9.95, Wereld €14.95) are flat rates. Change them in Admin under shipping options.

## Catalog

Products, regions and shipping are stored in Medusa. The storefront and admin do not call WooCommerce or WordPress. `apps/backend/src/scripts/import-bartek.ts` was a one-time import from the public WooCommerce API; it is not part of startup. Photos are in `apps/storefront/public/media`.

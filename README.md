# HP Power Lab: Outlet Passport

**Every litre, proven.** A fuel-pump trust platform (concept environment: sample outlets, sample data, no real SMS or payments).

Next.js App Router · TypeScript · Tailwind · Drizzle + Postgres (embedded PGlite when `DATABASE_URL` is unset) · next-intl (English/Hindi) · Leaflet + OpenStreetMap · PWA.

## Run locally
```bash
pnpm install
pnpm dev          # auto-migrates and auto-seeds on first boot, no database needed
pnpm test         # rules engine, claims guard, ledger, bill checks
pnpm build && pnpm e2e   # Playwright journeys (needs a running server on :3100)
```

## The claims ladder
`src/lib/claims.ts` is the only file allowed to contain the strongest words. `tests/claims.test.ts` fails the build if any other file uses them. Rules engine: `src/lib/rules.ts` (pure, unit-tested).

## Adapters (all in `src/server/providers.ts`)
| Adapter | Mock now | Real service via env |
|---|---|---|
| OtpProvider | on-screen "Demo OTP" chip | `SMS_PROVIDER=msg91` (+`MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`) or `twilio` (+`TWILIO_*`), and `DEMO_MODE=false` |
| VoucherProvider | `SAMPLE-XXXX` codes | `VOUCHER_PROVIDER_URL`, `VOUCHER_PROVIDER_KEY` |
| PriceProvider | per-city sample prices | replace `priceProvider.price()` with the price feed call |
| FeedAdapter | synthetic sales/tank/charger feed (seed) | write rows to `feed_days` from the HPCL feed |
| NotificationProvider | in-app inbox | add SMS/push sender in `notificationProvider.send` |
| GeocoderProvider | offline city/PIN table | replace `geocoder.geocode` (e.g. Nominatim) |
| StorageProvider | Postgres `files` table, purged after 90 days | swap `storage.put/get` for S3-compatible |
| LLMProvider | scripted fallback | `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`) |
| Brand | text wordmark | `src/brand.config.ts` |

## Deploy
`render.yaml` defines one Web Service + one Render Postgres (`/healthz` checks the database).

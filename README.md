# HP Power Lab: Outlet Passport

**Every litre, proven.** A fuel-pump trust platform (demo environment: sample outlets and sample rewards).

Next.js App Router · TypeScript · Tailwind · Drizzle + Postgres (embedded PGlite when `DATABASE_URL` is unset) · next-intl (English/Hindi) · Leaflet + OpenStreetMap · PWA.

## Run locally
```bash
pnpm install
pnpm dev          # auto-migrates and auto-seeds on first boot, no database needed
pnpm test         # rules engine, claims guard, ledger, bill checks, 48 assistant evals
pnpm build && pnpm e2e   # Playwright: 5 journeys, axe on every top-level route, access tests (starts a server on :3100)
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

### Free-tier cold starts
Render free web services sleep after about 15 minutes idle, so the first request after a pause can take 30 to 60 seconds. A paid instance removes the cold start. Render's free Postgres also expires after 30 days.

### Nightly demo reset
While `DEMO_MODE=true`, the server wipes every table and reseeds at 21:00 UTC (02:30 IST) so visitors always start from the same sample data. It never runs when `DEMO_MODE=false`.

### Optional environment variables (add in the Render dashboard)
| Variable | Effect |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters) | Creates or updates a real admin at boot, separate from the demo admin |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Turns on the AI bill reader and agents; otherwise scripted fallbacks answer |
| `SMS_PROVIDER`, `MSG91_*`, `TWILIO_*`, `DEMO_MODE=false` | Real SMS OTP |
| `VOUCHER_PROVIDER_URL`, `VOUCHER_PROVIDER_KEY` | Real voucher issuer |

## Agents
All agents are in `src/server/services/` (`assistant.ts`, `billreader.ts`, `agents.ts`). Each uses the Anthropic API with tool use when `ANTHROPIC_API_KEY` is set and a deterministic scripted fallback otherwise. They draft or summarise only: a person acts. Every run is logged to `agent_runs` (admin, Agents tab). Model output containing a strong claim word is discarded.
| Agent | Where | Can do | Cannot do |
|---|---|---|---|
| Bill reader | bill upload | read fields from a photo (strict JSON), then deterministic checks run | reward below the confidence threshold |
| Customer assistant | "Ask" button | search, read proof, prices, amenities, explain levels, open a report form | submit anything, reveal internal scores |
| Dealer copilot | Dealer, Proof | explain a band and next steps, in supportive words | change data, send anything |
| Watchtower analyst | Watchtower | summarise the queue, draft a visit brief | change levels, create penalties, close alerts |
| Fraud triage | Admin, Fraud | summarise clusters of flagged bills | reverse points |
Evals: `tests/evals/assistant.cases.ts` (48 prompts: wrong-claim traps, Hindi, prompt injection, out of scope) run with `pnpm test`.

## Access rules
Customers cannot read dealer data; dealers see their own outlet and aggregates only; officers see their area (`users.scope`, a list of cities; none means all areas); admin sees everything. The internal risk score, ranking inputs and weights are never returned by a public endpoint (tested). Ranking weights are versioned in `src/lib/rules.ts` (`RANK_WEIGHTS`) and every stored alert records the version.

## Known gaps
Leaflet with OpenStreetMap raster tiles (not MapLibre with `MAP_STYLE_URL`), lat/lng with bounding box plus Haversine (not PostGIS), a hand-written service worker (not Serwist), access rules enforced in the server layer (not Postgres row-level security). See `docs/LEGAL_REVIEW.md` for items that need a human decision.

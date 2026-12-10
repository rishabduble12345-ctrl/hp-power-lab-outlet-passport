# Progress

Last updated: 2026-12-10. Live at https://hp-power-lab-6hz0.onrender.com (Render, Postgres). Repo: rishabduble12345-ctrl/hp-power-lab-outlet-passport.

## Phases
| Phase | Scope | State |
|-------|-------|-------|
| 0 | Foundations: schema, seed, auth, tokens, `claimLabel` + lint guard | done |
| 1 | Customer core: QR landing, discover, outlet profile, amenities, passport | done |
| 2 | Dealer portal: daily close in under 60 s, proof dashboard, status, inbox, offers, QR kit | done |
| 3 | Bills and rewards: reader, deterministic checks, duplicate detection (image hash, bill number, perceptual hash), ledger, vouchers | done |
| 4 | Watchtower, certificates, KPI board, test centre, admin, area-scoped officers | done |
| 5 | Agents (customer assistant, bill reader, dealer copilot, Watchtower analyst, fraud triage) + 48 scripted evals + `agent_runs` log | done |
| 6 | Hardening: CSRF, rate limits, CSP, nightly demo reset, axe, access tests | done |

## How to resume
- `pnpm install`, then `pnpm dev`. With no `DATABASE_URL` it runs on embedded PGlite and seeds itself.
- `pnpm test` (unit, claims guard, evals), `pnpm build && pnpm e2e` (Playwright, 5 journeys, axe, access).
- Deploys on push to `main` through `render.yaml`.

## Known gaps (see README)
- Map is Leaflet with OpenStreetMap raster tiles, not MapLibre with `MAP_STYLE_URL`.
- No PostGIS: discover uses lat/lng with a bounding box plus Haversine.
- PWA uses a hand-written service worker, not Serwist.
- Row-level security is enforced in the server layer, not in Postgres policies.
- Everything external is a mock until its adapter is switched (README, "Switching a mock to a real service").

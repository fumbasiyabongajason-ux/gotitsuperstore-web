# Got It Shopping Intelligence

An isolated global shopping discovery and comparison application, operated independently from the existing Got It Superstore mall.

## Safety boundary
- All application code remains under `shopping-intelligence/`.
- Do not modify existing mall pages, root Netlify configuration, checkout, production data, or current deployment workflows.
- This app uses its own Neon project and database. It must never connect to HLM, HIMCP, or the mall's production database.

## Architecture
- Astro server-rendered application on Cloudflare Pages.
- Dedicated Neon PostgreSQL database: `gotit_shopping`.
- Server-side API layer only for database access. Never expose a Postgres connection string or privileged credential in browser code.
- Separate Node worker runtime with scheduler tick, authenticated queue polling, leases, retries and source-specific adapters.
- Editorial architecture is evidence-gated; generated text cannot invent factual price, stock, shipping, warranty or returns data.

## Three integrated engines
1. **Global discovery:** global catalogue search, market routes, localized product pages, retailer/category discovery and structured metadata.
2. **Comparison:** evidence-backed retailer offers, price freshness, currency conversion, shipping/duties/tax evidence and explainable recommendations.
3. **Intelligence and updates:** source-permission gates, scheduled ingestion, product identity matching, FX refresh, price/stock/terms job types, auditability and publication gates.

## Database
Ordered migrations `0001` through `0006` cover markets, retailers, products, offers, source permissions, ingestion jobs, FX rates, shipping quotes, return/warranty evidence, product identifiers, match candidates, recommendation snapshots, scheduler indexes and the disabled Frankfurter FX source candidate. The FX source and schedules remain disabled until its usage terms are reviewed and explicitly approved.

The initial reference seed contains 50 retailer positions and 12 categories. Retailers are reference records only; this does not imply stock or shipping coverage in every country.

## Public API
- `GET /api/health.json` — database connectivity check.
- `GET /api/retailers.json`, `/api/categories.json`, `/api/markets.json` — directory/reference data.
- `GET /api/products/search.json?q=...` — parameterized catalogue search.
- `GET /api/products/:id/offers.json?market=ZA` — offer and price freshness data.
- `GET /api/products/:id/comparison.json?market=ZA` — landed-cost comparison; total is withheld unless current verified price, shipping, duties, taxes and FX evidence exist.
- `GET /api/products/:id/recommendations.json?market=ZA` — explainable scoring from current verified prices and recent availability.
- `GET /:market/` and `/:market/products/:id` — localized market and product discovery pages.
- `GET /api/ops/health.json` — protected queue, source and ingestion health summary.

## Worker-only endpoints
Authenticated worker endpoints schedule due jobs, enqueue approved sources, atomically claim leased work, record completion/retry outcomes, and import eBay/FX observations. They require `WORKER_SHARED_SECRET`; imports independently verify that each source is permitted and enabled.

## Environment
Cloudflare Pages requires server-side `DATABASE_URL` and `WORKER_SHARED_SECRET`. The separate Node 22 worker requires `WORKER_API_BASE_URL` and the same shared secret. eBay and FX source IDs/credentials are supplied only after source approvals. Never commit credentials or expose them to browser code.

## Local quality gate
```bash
npm install
npm run check
npm --prefix worker test
npm run build
```
GitHub Actions runs Astro checks, worker syntax and adapter tests, production build and a critical dependency audit. It does not deploy or modify the existing mall.

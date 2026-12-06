# Got It Shopping Intelligence

An isolated global shopping discovery and comparison application, operated independently from the existing Got It Superstore mall.

## Safety boundary
- All application code remains under `shopping-intelligence/`.
- Do not modify existing mall pages, root Netlify configuration, checkout, production data, or current mall deployment workflows.
- This application uses its own Neon project and database. It must never connect to HLM, HIMCP, or the mall's production database.

## Integrated engines
1. **Global discovery:** searchable product catalogue, market-localized landing pages, product pages, retailer/category discovery and structured metadata.
2. **Comparison:** evidence-backed offers, price history, FX conversion, shipping/duties/tax evidence, returns/warranty evidence and explainable recommendations.
3. **Intelligence and updates:** source permission gates, scheduled ingestion, eBay and generic merchant/affiliate CSV adapters, FX refresh, deterministic product identity, AI-assisted unpublished editorial drafts, queue retry and operations health.

## Database
Ordered migrations `0001` through `0006` cover markets, retailers, products, offers, source permissions, ingestion jobs, FX rates, shipping quotes, return/warranty evidence, product identifiers, match candidates, recommendation snapshots, scheduler indexes and the disabled Frankfurter FX source candidate. The FX source and schedules remain disabled until source terms are reviewed and explicitly approved.

The initial reference seed contains 50 retailer positions and 12 categories. Retailers are reference records only; this does not imply stock or shipping coverage in every country.

## Public API
- `GET /api/health.json` — database connectivity.
- `GET /api/retailers.json`, `/api/categories.json`, `/api/markets.json` — reference directories.
- `GET /api/products/search.json?q=...` — catalogue search.
- `GET /api/products/:id/offers.json?market=ZA` — offer and price freshness.
- `GET /api/products/:id/price-history.json?market=ZA&days=90` — verified price observations with source evidence.
- `GET /api/products/:id/comparison.json?market=ZA` — landed-cost comparison; total withheld unless current verified price, shipping, duties, taxes and FX evidence exist.
- `GET /api/products/:id/recommendations.json?market=ZA` — explainable scoring from current verified prices and recent availability.
- `GET /:market/` and `/:market/products/:id` — localized discovery and product pages.
- `GET /api/ops/health.json` — protected queue, source and ingestion health summary.

## Worker and adapters
The Node 22 worker runs a scheduler tick, claims authenticated leased jobs and routes them by the approved source adapter configuration:
- eBay Browse API (`ebay-browse-v1`)
- Merchant/affiliate CSV feed (`merchant-csv-v1`), with approved HTTPS host, optional bearer token, field mapping, 10 MB/2,000-row bounds and retailer-domain validation
- Frankfurter reference FX (`frankfurter-v1`)
- OpenAI Responses API or Gemini generateContent for unpublished editorial drafts

Editorial output is saved as `draft` with `needs_review`; no automatic publication. Other job types fail closed until a dedicated adapter is implemented.

## Environment and deployment
Cloudflare Pages requires server-side `DATABASE_URL` and `WORKER_SHARED_SECRET`. The separate worker requires `WORKER_API_BASE_URL` and the same shared secret. eBay, merchant feed, FX and AI credentials are configured only after the respective source/access requirements are met. Never commit credentials or expose them to browser code.

## Quality gate
```bash
npm install
npm run check
npm --prefix worker test
npm run build
npm audit --audit-level=critical
```
GitHub Actions runs these checks. It does not deploy or modify the existing mall.

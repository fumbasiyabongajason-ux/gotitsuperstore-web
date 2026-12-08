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
Ordered migrations `0001` through `0008` cover markets, retailers, products, offers, source permissions, ingestion jobs, FX rates, shipping quotes, return/warranty evidence, product identifiers, match candidates, recommendation snapshots, scheduler/FX infrastructure and integrity/performance indexes. The Frankfurter FX source and schedule remain disabled until source terms are reviewed and explicitly approved.

The initial reference seed contains 50 retailer positions and 12 categories. Retailers are reference records only; this does not imply stock or shipping coverage in every country.

## Search discovery and transparency
- `/robots.txt` publishes crawl rules and the sitemap location.
- `/sitemap.xml` includes active market pages and only product pages with a retailer listing and a verified price observed within the last seven days.
- The homepage publishes a canonical URL; product pages use canonical URLs and Product structured data.
- `/affiliate-disclosure` explains that identified affiliate links may earn commission. Product pages use the approved affiliate destination when one is present and disclose it beside the offer list.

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
The Node 22 worker runs a scheduler tick, claims authenticated leased jobs and routes them by approved source configuration:
- eBay Browse API (`ebay-browse-v1`)
- Merchant/affiliate CSV feed (`merchant-csv-v1`), with approved HTTPS host, optional bearer token, field mapping, 10 MB/2,000-row bounds and retailer-domain validation
- Frankfurter reference FX (`frankfurter-v1`)
- OpenAI Responses API or Gemini generateContent for unpublished editorial drafts

Only registered adapters are scheduled and accepted by the queue. The worker re-checks that a source remains both permitted and enabled at claim time, not only at enqueue time. Editorial output is saved as `draft` with `needs_review`; no automatic publishing.

## Environment and deployment
Cloudflare Pages requires server-side `DATABASE_URL` and `WORKER_SHARED_SECRET`. The manual Pages workflow additionally requires GitHub secret `CLOUDFLARE_API_TOKEN` and repository variable `CLOUDFLARE_ACCOUNT_ID`; it can deploy only from `feat/global-shopping-intelligence` after the explicit `DEPLOY` confirmation. Keep database and worker secrets in their respective hosting environments, not in the GitHub workflow.

The GitHub Actions worker runs bounded scheduled batches and requires the repository secret `WORKER_SHARED_SECRET`. A protected merchant CSV feed can additionally use the repository secret `MERCHANT_FEED_TOKEN`. eBay, merchant feed, FX and AI credentials are configured only after the respective source/access requirements are met. Credentials remain server-side; never commit them or expose them to browser code.

Google Search Console reporting is available at `GET /api/search-console.json`. Configure `SEARCH_CONSOLE_CLIENT_ID`, `SEARCH_CONSOLE_CLIENT_SECRET`, `SEARCH_CONSOLE_REFRESH_TOKEN` and the exact `SEARCH_CONSOLE_SITE_URL` as server-side Cloudflare Pages environment variables. See `SEARCH_CONSOLE_AND_FEED_SETUP.md` for OAuth and feed setup.

## Quality and release gate
```bash
npm install
npm run release:preflight
npm run check
npm --prefix worker test
npm run build
npm audit --audit-level=high
```
GitHub Actions runs the integrated release checks. The existing mall is not deployed by this workflow.

Production is not considered ready until the dedicated database migration is applied, hosting secrets are configured, at least one retailer source is permitted and enabled, live ingestion and end-to-end smoke tests pass, and both the Pages app and worker are deployed and observed healthy. Keep this PR in draft until those gates pass.

# Integrated Global Shopping Intelligence Engine

## Delivery model
One engine, one branch, one consolidated PR. All engineering work remains on `feat/global-shopping-intelligence`; no feature-by-feature PR fragmentation.

## Integrated scope
1. Source governance and ingestion adapters with permission gates, evidence retention and retries.
2. Canonical product identity, GTIN/brand/model normalization and reviewable match candidates.
3. Offer intelligence with verified price freshness, stock state and price history.
4. Global commerce evidence for markets, FX, shipping, duties, taxes, returns and warranties.
5. Cross-retailer comparison and explainable recommendations; totals withheld when evidence is incomplete.
6. Global catalogue search, market-localized pages, product pages and responsive discovery.
7. Structured metadata and evidence-gated editorial drafts.
8. Scheduler, queue, bounded worker concurrency, lease recovery and operations health.
9. Security headers, secret isolation, source-term gates, input validation and dependency auditing.
10. Integrated CI, monitoring, deployment configuration and release verification.

## Integrated implementation
- Authenticated scheduler tick; due schedules enqueue only permitted and enabled sources.
- Dynamic worker routing based on each approved source's adapter configuration.
- eBay Browse, generic merchant/affiliate CSV and Frankfurter FX adapters.
- CSV bounds: HTTPS only, approved feed host, redirects disabled, 10 MB and 2,000 rows maximum; product URLs constrained to retailer HTTPS domain.
- OpenAI/Gemini editorial generation using verified product evidence; drafts are never auto-published.
- FX-aware cross-market comparison; landed totals require current verified price, shipping, duties, taxes and fresh FX evidence.
- Deterministic recommendations, verified price history, localized market/product routes and Product structured data.
- Protected operations health, security headers and CI for Astro, worker syntax/tests, production build and critical dependency audit.
- Integrity indexes prevent duplicate verified FX observations and accelerate verified offer/freshness queries.

## Release boundaries
- Existing mall pages, checkout, root Netlify config, production database and mall deployment workflow remain untouched.
- eBay, merchant feeds and Frankfurter sources remain disabled until access and applicable use terms are reviewed and approved.
- Retailer prices, availability, shipping, taxes, returns and warranty facts must be evidence-backed and timestamped. AI may explain evidence, never invent it.
- Production deployment requires real Cloudflare/Neon/worker secrets, at least one approved retailer source, successful end-to-end ingestion, CI green, monitoring and smoke tests.
- Keep this PR in draft until all release gates pass. Do not merge or enable production traffic prematurely.

# Integrated Global Shopping Intelligence Engine

## Delivery model
One engine, one branch, one consolidated PR. All remaining engineering work stays on `feat/global-shopping-intelligence`; no feature-by-feature PR fragmentation.

## Integrated engine scope
1. Source governance and ingestion adapters with permission gates, evidence retention and retries.
2. Canonical product identity, GTIN/brand/model normalization and reviewable match candidates.
3. Offer intelligence with verified price freshness, stock state and price history.
4. Global commerce evidence for markets, FX, shipping, duties, taxes, returns and warranties.
5. Cross-retailer comparison and explainable recommendations; totals withheld when evidence is incomplete.
6. Global catalogue search, market-localized pages, product pages and responsive discovery.
7. Structured metadata and evidence-gated editorial publishing.
8. Scheduler, queue, bounded worker concurrency, lease recovery and operations health.
9. Security headers, secret isolation, source-term gates, input validation and dependency auditing.
10. Integrated CI, monitoring, deployment configuration and release verification.

## Integrated implementation
- Authenticated scheduler tick in the worker runtime; due schedules enqueue only permitted and enabled sources.
- Frankfurter reference FX adapter/importer with source approval checks and duplicate-day protection.
- FX conversion in cross-market comparison; landed totals require current verified price, shipping, duties, taxes and fresh FX evidence.
- Deterministic recommendation API using current verified prices and recent availability.
- Localized market/product routes, canonical metadata and Product structured data.
- Interactive catalogue search, search-results route and protected operations health.
- Security headers and CI checks for Astro, worker syntax/tests, production build and critical dependency audit.

## Release boundaries
- Existing mall pages, checkout, root Netlify config, production database and mall deployment workflow remain untouched.
- eBay and Frankfurter sources remain disabled until API/feed access and use terms are reviewed and approved.
- Retailer prices, availability, shipping, taxes, returns and warranty facts must be evidence-backed and timestamped. AI may explain evidence, never invent it.
- Production deployment requires real Cloudflare/Neon/worker secrets, an approved retailer source, successful end-to-end ingestion, CI green, monitoring and smoke tests.
- Keep this PR in draft until all release gates pass. Do not merge or enable production traffic prematurely.

# Integrated Global Shopping Intelligence Engine

## Delivery model
This is the single consolidated delivery for Got It Shopping Intelligence. All remaining engineering work is implemented on the existing `feat/global-shopping-intelligence` branch and tracked in this PR. Do not split the work into parallel feature PRs unless a repository or platform constraint makes that unavoidable.

## Engine scope
The application is an isolated global shopping discovery and comparison platform operated independently from the existing Got It Superstore mall.

1. **Source and ingestion engine** — permission-gated retailer connectors, scheduled ingestion, idempotent jobs, retries, source provenance and evidence retention.
2. **Product identity engine** — canonical product matching, GTIN/brand/model normalization, duplicate detection and confidence scoring.
3. **Offer intelligence engine** — price/stock observations, freshness, currency conversion, price history and verified-offer rules.
4. **Global commerce engine** — market-specific retailer availability, shipping destinations/quotes, taxes/duties where supported, returns and warranty evidence.
5. **Comparison and recommendation engine** — comparable-offer selection, total-cost context, transparent scoring and explainable recommendations.
6. **Discovery and experience engine** — search, filters, localized market routes, product pages and responsive user experience.
7. **Content and SEO engine** — structured data, canonical/hreflang strategy, market metadata and AI-assisted editorial content gated by verified facts.
8. **Automation and scheduling engine** — recurring source/FX/stock/terms refreshes, bounded concurrency, backoff, dead-letter handling and operator-visible run state.
9. **Security and governance engine** — secret isolation, source terms/approval controls, dependency/security review, input validation, rate limiting and audit trail.
10. **Reliability and release engine** — integration tests, CI, monitoring, backup/recovery checks, deployment configuration and production verification.

## Current implementation baseline
- Isolated Astro application under `shopping-intelligence/`.
- Dedicated Neon database; no HLM, HIMCP or existing mall database dependency.
- Initial global reference data and read APIs.
- Authenticated queue API with idempotent enqueue, atomic worker claims, leases and bounded retry handling.
- Standalone Node worker runtime.
- eBay Browse API adapter and importer implemented behind a disabled/unpermitted source approval gate.
- Cloudflare Pages deployment is not yet enabled for production; required secrets and approved live source credentials are not yet configured.

## Non-negotiable boundaries
- Do not modify existing mall pages, checkout, root Netlify configuration, production database or current mall deployment workflow.
- Do not activate a retailer source until its API/feed access and applicable terms are verified and the source is explicitly permitted and enabled.
- Never invent or silently infer price, stock, shipping, duties, returns or warranty facts. Retain evidence and timestamps.
- AI may summarize verified evidence; it is not the source of commerce facts.
- Keep all work on this branch and this PR. Keep the PR draft until integrated checks and production-readiness gates pass.

## Integrated completion gates
A component is not considered complete merely because its files exist. It must be wired into the engine, have deterministic validation/tests, preserve evidence and failure states, and be exercised through the integrated CI path. Production release requires:
- dependency/security findings triaged and remediated or explicitly accepted;
- schema migrations applied and verified against the dedicated Neon project;
- Cloudflare server-side secrets and worker runtime configuration set without exposing credentials;
- at least one retailer source legally/technically approved and successfully ingested end-to-end;
- product identity, comparison, localization and recommendation paths validated with evidence-backed fixtures/live permitted data;
- scheduled automation, retry/dead-letter and monitoring paths verified;
- production build and CI green;
- production deployment smoke-tested without touching the existing mall.

## PR policy
One engine, one branch, one consolidated PR. No feature-by-feature PR fragmentation. Do not merge or enable production deployment until the final release gates are satisfied and reviewed.

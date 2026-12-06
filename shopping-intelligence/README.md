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
- Separate scheduled ingestion and AI editorial pipeline.
- Provider-independent AI adapter for Gemini/OpenAI; models cannot invent factual price, stock, shipping, warranty, or returns data.

## Three engines
1. **Global discovery:** market, category, retailer, and product discovery.
2. **Comparison:** evidence-backed comparisons across retailers and markets, with currency, availability, shipping and freshness context.
3. **Intelligence and updates:** scheduled source ingestion, validation, price freshness checks, AI summaries, and publication gates.

## Database
The Neon schema is tracked in ordered migrations `0001` through `0005`. In addition to markets, retailers, products, offers, sources, schedules, ingestion and audit records, it now includes global shipping quotes, exchange rates, return/warranty evidence, product identifiers, human-reviewable product match candidates, and recommendation evidence snapshots. Migration `0005_product_intelligence.sql` adds the product identity and recommendation layer.

The initial reference seed contains the 50 retailer positions from the existing store specification and 12 matching categories. Retailers are reference records only; this does not imply stock or shipping coverage in every country.

All price and availability claims must retain provenance and timestamps. Sources must be official APIs, affiliate/merchant feeds, or otherwise explicitly permitted sources. Unverified or stale data must not be presented as verified.

## API routes
- `GET /api/health.json` — server-side database connectivity check.
- `GET /api/retailers.json` — active retailer directory.
- `GET /api/categories.json` — categories and current product counts.
- `GET /api/markets.json` — active supported market directory and currencies.
- `GET /api/products/search.json?q=...` — parameterized product search.
- `GET /api/products/:id/offers.json?market=ZA` — retailer offers with verified prices only when the latest observation is verified and no older than seven days; stale/unverified offers are explicitly labelled.
- `GET /api/products/:id/comparison.json?market=ZA` — cross-retailer offer comparison with source timestamps, evidence URLs, price freshness and explicit currency-conversion status; it never ranks stale or unverified prices as verified.

These are read-only public endpoints. No write or ingestion endpoint is exposed publicly.

## Environment and deployment
Set `DATABASE_URL` as a **server-side Cloudflare Pages secret** for both preview and production environments. Do not prefix it with `PUBLIC_`, commit it, or place it in client-side code. The deployment remains disabled until the secret is configured and CI passes.

For local development, copy `.env.example` to a private `.env` file and supply a Neon connection string for the dedicated project.

## Local development
```bash
npm install
npm run dev
npm run check
npm run build
npm run preview
```

## Quality gate
GitHub Actions workflow `.github/workflows/shopping-intelligence-ci.yml` runs Astro type-checking and a production build when this application changes. It does not deploy the existing mall.

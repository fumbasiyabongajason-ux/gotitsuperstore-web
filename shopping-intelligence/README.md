# Got It Shopping Intelligence

An isolated global shopping discovery and comparison application, operated independently from the existing Got It Superstore mall.

## Safety boundary
- All application code remains under `shopping-intelligence/`.
- Do not modify the existing mall pages, root Netlify configuration, checkout, production data, or current deployment workflows.
- This app uses its own Neon project and database. It must never connect to HLM, HIMCP, or the mall's production database.

## Architecture
- Astro static-first frontend; deployment will be configured separately from the existing mall.
- Dedicated Neon PostgreSQL database: `gotit_shopping`.
- Server-side API layer only for database access. Never expose a Postgres connection string or privileged credential in browser code.
- Separate scheduled ingestion and AI editorial pipeline.
- Provider-independent AI adapter for Gemini/OpenAI; models cannot invent factual price, stock, shipping, warranty, or returns data.

## Three engines
1. **Global discovery:** market, category, retailer, and product discovery.
2. **Comparison:** evidence-backed comparisons across retailers and markets, with currency, availability, shipping and freshness context.
3. **Intelligence and updates:** scheduled source ingestion, validation, price freshness checks, AI summaries, and publication gates.

## Database
The initial Neon schema is tracked in `db/migrations/0001_initial.sql`. It covers markets, retailers, retailer-market availability, categories, canonical products, retailer listings, price observations, data-source permissions, ingestion runs, schedules, AI content, and audit events.

All price and availability claims must retain provenance and timestamps. Sources must be official APIs, affiliate/merchant feeds, or otherwise explicitly permitted sources. Unverified or stale data must not be presented as verified.

## Local development
```bash
npm install
npm run dev
npm run check
npm run build
npm run preview
```

## Environment
Copy `.env.example` to a private local environment file. Never commit real credentials. The database URL is server-only and must not use a `PUBLIC_` prefix.

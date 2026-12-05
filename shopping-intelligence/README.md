# Got It Shopping Intelligence

An isolated global shopping discovery and comparison application. This application is intentionally separate from the existing Got It Superstore mall.

## Protection boundary
- Do not edit, move, rename, or delete existing mall files.
- Do not change the root Netlify configuration or existing deployment workflows.
- All application code lives under `shopping-intelligence/`.
- Database work uses a dedicated Supabase project, never HLM, HIMCP, or the mall's production data.
- New deployment must target this directory only.

## Initial architecture
- Astro static-first frontend, deployed independently on Cloudflare Pages.
- Dedicated Supabase Postgres project for retailer/product/offer/comparison data.
- Separate scheduled ingestion and AI editorial pipeline.
- Gemini/OpenAI provider adapter; models never invent factual price or stock fields.
- Source provenance, currency, market, timestamps, freshness and verification status on every offer.

## Engines
1. Discovery: market/category/retailer/product discovery and SEO landing pages.
2. Comparison: product and retailer comparisons with evidence-backed recommendations.
3. Intelligence: scheduled ingestion, validation, AI summaries and gated publishing.

## Development
```bash
npm install
npm run dev
npm run build
npm run preview
```

## Data policy
Only retailer feeds, official APIs, affiliate feeds, or permitted public sources. Never fabricate price, stock, shipping, warranty or returns data. AI-generated editorial content must be reviewed against stored source facts and pass quality checks before publication.

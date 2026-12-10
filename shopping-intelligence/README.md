# Got It Shopping Intelligence

Got It Shopping Intelligence is the product-research and retailer-comparison publication operated by **Got It Superstore (Pty) Ltd**, trading through **gotitsuperstore.co.za**, South Africa (CIPC registration no. **2023/224652/07**). It is a companion to the existing Got It Superstore mall, not a replacement for it.

## Product direction

The primary comparison answers: **Which store is cheaper for this exact product?** A product page groups retailer listings under one matched product identity and highlights the lowest current verified product price in the selected market. It does not compare unrelated products or model variants as though they were the same item.

- Product identity uses available GTIN/UPC/EAN, MPN, brand, model and variant attributes.
- The cheapest-store highlight uses current verified price evidence in the selected market currency.
- Delivery, shipping, duties, taxes, returns and warranty are separate facts. A delivered/landed total is calculated only when the required current evidence exists.
- Stale, unverified or mismatched offers never qualify for the cheapest-store claim.
- Retailer stock, checkout, fulfilment, returns and warranty remain the retailer's responsibility.

The publication also covers product specifications and model differences, product launches, buying guides, retailer profiles and comparisons, shopping news and demand-led category research.

## Public website pages

- / — same-product store comparison proposition and product discovery.
- /insights and /insights/:slug — published product insights, buying guides, retailer research and shopping news.
- /about, /services, /contact — company, services and contact information.
- /privacy and /terms — public privacy notice and website terms.
- /affiliate-disclosure — commercial relationship disclosure.
- /dashboard — private, noindex operational and editorial pipeline status.
- /:market/ and /:market/products/:id — market and product comparison pages.

The Contact page links to the established Got It Superstore contact form. No new telephone number, street address or general contact email is invented. Security disclosures use the existing security contact at security@gotitsuperstore.co.za.

## Company identity and relationship to the mall

Got It Shopping Intelligence is operated by Got It Superstore (Pty) Ltd, trading through gotitsuperstore.co.za, CIPC registration no. 2023/224652/07, South Africa. The companion site remains isolated from the existing mall's pages, checkout, production database, root Netlify configuration and deployment workflows. The mall remains at https://gotitsuperstore.co.za/.

Got It is a shopping research and affiliate discovery business, not the retailer of third-party products. Retailers handle sales, payments, stock, delivery, returns and warranties. Affiliate links are disclosed; commissions do not add a charge to the shopper.

## Public-web editorial publication

The publication is research-led and does not depend on retailer API/feed approval. Editorial staff research publicly accessible web sources, use factual information and short attributed quotations only where appropriate, write original summaries and analysis, and link readers to the original publisher. Public availability is not treated as permission to republish articles, images, databases or substantial copied text. Source links and attribution are recorded; article claims are checked and dated. No login, private account access, paywall bypass, CAPTCHA bypass or restricted scraping is used.

Migration `0010_public_web_editorial_seed.sql` adds three sourced launch articles: a South African smartphone buying checklist, a practical smartphone model-comparison method, and a guide to phone warranties and consumer rights. Migration `0011_mall_product_seo_articles.sql` adds 47 original product-specific buying guides based on the mall's 61-entry daily product pool. Each guide has a unique SEO title, description, keyword set and retailer source link. Migrations 0012–0013 complete the category-specific buying checks, attach the first-party mall catalogue source, add five intent-led SEO keywords per page and publish the 47 guides after editorial review. The three initial explainers remain published and now also carry SEO keywords. The database contains 50 separate published article pages, plus separate About, Services, Contact, Privacy, Terms and Affiliate Disclosure pages. The homepage, research index and each article route display a session-only Read & Agree gate for the Terms of Use and acknowledgement of the Privacy Notice. The gate does not collect marketing consent and article content remains server-rendered for search indexing. The 47 guides do not claim current prices, stock, shipping or search-volume rankings.

## Evidence-led editorial publication

Migration 0009_editorial_publication.sql adds editorial articles, source attribution and claim verification. The public insights routes expose only non-expired articles marked published. The database publication gate requires a passed fact-check, a publication timestamp and at least one attributable source with an approved use basis. AI-generated material remains a draft/review item until a human reviewer verifies it.

Search interest is a demand signal, not proof of purchases. Claims such as “most purchased”, “cheapest”, “fastest delivery” or “best retailer” require the relevant sales, price, delivery or transparent evaluation evidence. Public RSS availability or robots.txt does not by itself grant commercial reuse rights.

## Database

Ordered migrations 0001 through 0013 cover markets, retailers, products, offers, source permissions, ingestion jobs, FX rates, shipping quotes, return/warranty evidence, product identifiers, match candidates, recommendation snapshots, scheduler/FX infrastructure, integrity indexes and the editorial publication/evidence model. Apply all migrations to the dedicated Neon database before deploying the app.

The initial reference seed contains 50 retailer positions and 12 categories. Retailer records are reference inventory only; they do not imply permission to ingest, stock availability or shipping coverage. Public-web editorial research can proceed independently. Retailer feed ingestion and exact live-price comparisons remain optional, separate capabilities and require their own lawful source access.

## Search discovery and transparency

- /robots.txt publishes production crawler rules and the sitemap location; previews are noindexed.
- /sitemap.xml includes public static pages, published/non-expired editorial articles, active market pages and only product pages with a retailer listing and a verified price observed within the last seven days.
- Homepage, editorial and product pages publish canonical metadata; product and article pages use appropriate structured data.
- /affiliate-disclosure explains commission relationships and retailer responsibility.

## Public API

- GET /api/health.json — database connectivity.
- GET /api/retailers.json, /api/categories.json, /api/markets.json — reference directories.
- GET /api/products/search.json?q=... — catalogue search.
- GET /api/products/:id/offers.json?market=ZA — offer and price freshness.
- GET /api/products/:id/price-history.json?market=ZA&days=90 — verified price observations with source evidence.
- GET /api/products/:id/comparison.json?market=ZA — landed-cost comparison; total withheld unless current verified price, shipping, duties, taxes and FX evidence exist.
- GET /api/products/:id/recommendations.json?market=ZA — explainable scoring from current verified prices and recent availability.
- GET /api/search-console.json — aggregate Search Console metrics.
- GET /api/ops/health.json — protected queue, source and ingestion health summary.

## Worker and adapters

The Node 22 worker runs a scheduler tick, claims authenticated leased jobs and routes them by approved source configuration:
- eBay Browse API (ebay-browse-v1)
- Merchant/affiliate CSV feed (merchant-csv-v1)
- Frankfurter reference FX (frankfurter-v1)
- OpenAI Responses API or Gemini generateContent for unpublished editorial drafts

Only registered adapters are scheduled and accepted by the queue. The worker re-checks that a source remains permitted and enabled at claim time. Editorial AI output is not automatically published.

## Environment and deployment

Cloudflare Pages requires server-side DATABASE_URL and WORKER_SHARED_SECRET. GitHub Actions requires the corresponding worker secret and deployment credentials. Search Console OAuth variables are documented in SEARCH_CONSOLE_AND_FEED_SETUP.md. Keep all credentials server-side; never commit them or expose them to browser code.

The free Pages hostname is https://gotit-shopping-intelligence.pages.dev. The custom hostname intelligence.gotitsuperstore.co.za is already attached to the Pages project but is pending because its CNAME is not yet present. Add CNAME host intelligence -> gotit-shopping-intelligence.pages.dev at the authoritative DNS provider; do not change nameservers or the mall root/www records. Follow CUSTOM_DOMAIN_SETUP.md.

## Custom hostname handoff\n\nSee CUSTOM_DOMAIN_SETUP.md for the exact CNAME record and verification steps. See FINAL_OWNER_SETUP.md for the complete credentials, approved-source and release handoff checklist. The DNS provider is not assumed; use the provider currently authoritative for gotitsuperstore.co.za.\n\n## Quality and release gate

```bash
npm install
npm run release:preflight
npm run check
npm --prefix worker test
npm run build
npm audit --audit-level=high
```

Production is not ready until migrations 0001–0013 and earlier migrations are applied, hosting secrets are configured, seeded editorial pages render correctly, editorial review/publication and source attribution are tested, CI is green, Pages is deployed and healthy, and the custom-domain DNS/TLS check passes. Retailer feed approval is not a launch blocker for the editorial publication. Exact store-price comparisons remain unavailable until trustworthy current public evidence or a separately authorised feed is available. Keep the consolidated PR in draft until these release gates pass.
\n\n## Privacy launch gate\nThe public Privacy Notice covers POPIA and international privacy frameworks where applicable. Before production, confirm the Information Officer is registered with the South African Information Regulator, privacy requests reach the designated contact, and the published description matches actual Cloudflare, Neon, GitHub, Google and Formspree retention and transfer settings. Publishing the notice alone does not establish operational compliance.\n

## Production deployment boundaries

- This application is built and deployed from the `shopping-intelligence/` directory only.
- Cloudflare Pages production uses the `main` branch and the dedicated `gotit-shopping-intelligence` Pages project.
- Keep Neon connection strings, worker shared secrets, and provider credentials in Cloudflare's server-side environment settings or GitHub Actions secrets; never commit their values.
- Changes confined to `shopping-intelligence/**` must not trigger the main mall's Netlify deployment.
- The main mall's root application, checkout, and production database are separate and must not be used by this application.

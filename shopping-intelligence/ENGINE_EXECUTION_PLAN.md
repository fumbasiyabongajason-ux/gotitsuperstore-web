# Integrated Got It Shopping Intelligence Engine

## Delivery model
One engine, one branch, one consolidated PR. All engineering work remains on feat/global-shopping-intelligence. No separate editorial engine and no fragmented feature PRs.

## Product purpose
A shopping intelligence publication operated by Got It Superstore, a division of Siyabonga Fumba (Pty) Ltd (CIPC 2023/224652/07). Its core comparison is: **which retailer is cheaper for the same exact product?** Product identity and variant matching happen before prices are ranked. Editorial research, buying guides, product news and retailer intelligence attract and educate shoppers; verified store comparisons help them decide where to buy.

## Integrated scope
1. Exact product identity and variant matching.
2. Same-product, same-market retailer offer comparison with a cheapest-current-verified-store highlight.
3. Separate evidence for delivery, duties, taxes, returns and warranty; landed totals only when complete.
4. Product specifications, model comparisons, launches, buyer guides, shopping news and retailer research.
5. Evidence-linked editorial sources and claim verification, human review and guarded publication.
6. Demand discovery using connected Search Console, authorised keyword/trend sources and first-party search activity.
7. Approved retailer/product data feeds, source permission gates and ingestion retries.
8. SEO, canonical metadata, Article/Product structured data, evidence-gated sitemap and noindex previews.
9. Operations dashboard, queue, bounded worker concurrency, lease recovery and health checks.
10. Security, secret isolation, privacy boundaries, CI and production release checks.

## Editorial trust rules
- Search interest does not prove sales or purchases.
- A “cheapest store” label requires current verified offers for the same matched product and market currency.
- “Fastest delivery” requires current destination-specific retailer delivery evidence.
- “Best retailer” requires explicit criteria and evidence.
- RSS feeds and robots.txt are not commercial content licences; source reuse must be reviewed.
- AI can assist with research and drafting, but articles remain unpublished until sources and factual claims are reviewed.
- Published pages require passed fact-check status and attributable sources with a permitted use basis.

## Integrated implementation
- Product page identifies the lowest current verified offer from matched listings and displays the observation time.
- Existing comparison API continues to calculate landed cost only when current verified price, shipping, duties, taxes and fresh FX evidence exist.
- Editorial migration 0009 adds articles, sources, claims and a database publication gate.
- /insights and /insights/:slug expose only published, non-expired articles and source attributions.
- About, Services and Contact pages carry the verified Got It Superstore company identity and existing contact route.
- Scheduler, worker, approved feeds, Search Console reporting and evidence-gated SEO remain integrated.

## Release boundaries
- Existing mall pages, checkout, root Netlify config, production database and mall deployment workflow remain untouched.
- Retailer feeds remain disabled until access and applicable use terms are documented and approved.
- No fabricated prices, products, availability, delivery claims, retailer policies, search volumes or sales rankings.
- Credentials are configured only after implementation; no secrets are placed in source code or chat.
- Custom subdomain is attached only after the current DNS provider is confirmed; root mall DNS remains unchanged.
- Keep this PR in draft until migration, credentials, approved source, live ingestion, preview smoke tests, monitoring and custom-domain checks pass.

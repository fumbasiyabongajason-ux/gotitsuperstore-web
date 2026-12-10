# Integrated Got It Shopping Intelligence Engine

## Delivery model
One engine, one branch, one consolidated PR. All engineering work remains on feat/global-shopping-intelligence. No separate editorial engine and no fragmented feature PRs.

## Product purpose
A public-web-research-driven shopping intelligence publication operated by Got It Superstore (Pty) Ltd, trading through gotitsuperstore.co.za (CIPC 2023/224652/07). The publication researches publicly available product information, consumer guidance, launches, category developments and retailer information; turns verified facts into original, useful articles; and links to its sources. It does not wait for retailer API credentials or feed approvals to publish editorial research.

The separate comparison capability answers **which store is cheaper for this exact product?** That claim is made only when current, public, reliable price evidence exists for the same exact product, condition and market. It is not simulated or inferred from editorial research. If evidence is unavailable, the page explains that no verified comparison is currently available.

## Integrated scope
1. Public-web research and original editorial explainers, buying guides, model comparisons, product news and category research.
2. Source register with publisher, URL, access date, attribution and evidence for individual factual claims.
3. Same-product, same-market retailer price comparison only when current, reliable price evidence is available.
4. Separate evidence for delivery, duties, taxes, returns and warranty; landed totals only when complete.
5. Human editorial review, clear update dates and guarded publication.
6. Demand discovery using public trend/search evidence and first-party Search Console data where configured; never treat search interest as purchases.
7. Optional retailer feeds and ingestion remain separate from the editorial publishing path.
8. SEO, canonical metadata, Article/Product structured data, evidence-gated sitemap and noindex previews.
9. Operations dashboard, queue, worker recovery and health checks.
10. 47 additional mall-product buying guides, each with SEO title, description, keyword phrases and source link; AI-assisted content remains in editorial review until approved.
11. Security, privacy boundaries, CI and production release checks.\n12. Mall-themed welcome page, session-only Read & Agree gate across the 50 editorial routes, separate About/Services/Contact pages, and POPIA/international privacy notice.

## Public-web research rules
- Use publicly accessible web pages and primary sources wherever possible; cite/link sources and record access dates.
- Write original explanations and analysis. Do not copy whole articles, images, tables or proprietary databases.
- Public availability, RSS or robots.txt is not a blanket content-reuse licence; link-only attribution is sufficient for factual research when the article uses original wording and does not reproduce protected material.
- No login to private accounts, paywall bypass, CAPTCHA/WAF bypass, credential sharing, or restricted scraping.
- Date time-sensitive facts and revisit them; stale prices, policies and product availability must not be presented as current.
- Claims such as “most purchased”, “cheapest”, “fastest delivery” or “best retailer” require the relevant evidence. If unavailable, do not make the claim.
- AI may assist with research and drafting, but source and claim checks plus human review remain required before publication.

## Release boundaries
- Existing mall pages, checkout, root Netlify config, production database and mall deployment workflow remain untouched.
- Retailer feed approval is not required for editorial launch. Feeds are optional and remain disabled unless their access and data-use terms are documented.
- No fabricated prices, products, availability, delivery claims, retailer policies, search volumes or sales rankings.
- Credentials are configured only after implementation; no secrets are placed in source code or chat.
- Custom subdomain is attached only after the current DNS provider is confirmed; root mall DNS remains unchanged.
- Keep this PR in draft until migrations 0001–0013, preview, all 50 article URLs, source attribution, CI, monitoring and custom-domain checks pass.

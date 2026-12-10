# Final owner setup checklist

The application code and dedicated database schema are prepared. Do not send secrets in chat or commit them to GitHub. Add them only to the named Cloudflare Pages environment or GitHub Actions secret/variable.

## 1. Cloudflare Pages — Preview and Production

Set the following server-side variables in both environments as applicable:

- `DATABASE_URL` — connection string for the dedicated Neon project `GotItShoppingIntelligence`, database `gotit_shopping`. Do not use the existing mall database.
- `WORKER_SHARED_SECRET` — long random secret. The value must exactly match the GitHub Actions secret.
- Search Console OAuth variables (`SEARCH_CONSOLE_CLIENT_ID`, `SEARCH_CONSOLE_CLIENT_SECRET`, `SEARCH_CONSOLE_REFRESH_TOKEN`, `SEARCH_CONSOLE_SITE_URL`) only when enabling Search Console reporting.

Keep database and OAuth credentials server-side; do not expose them as public build variables.

## 2. GitHub repository — Actions secrets and variables

Repository: `fumbasiyabongajason-ux/gotitsuperstore-web`

**Core secrets**
- `WORKER_SHARED_SECRET` — same value as Cloudflare Pages.
- `CLOUDFLARE_API_TOKEN` — token with the required Pages edit permissions for the isolated project.

**Optional editorial/search secrets**
- `AI_API_KEY` — only if AI-assisted research/drafting is enabled.
- Search Console OAuth values only if Search Console reporting is enabled.

**Optional retailer integration secrets**
- `MERCHANT_FEED_TOKEN`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` only if a lawful, separately approved retailer feed/API is deliberately added later. These are not required for editorial publishing.

**Variables**
- `CLOUDFLARE_ACCOUNT_ID` — connected Cloudflare account ID.
- `AI_PROVIDER` (`openai` or `gemini`) and `AI_MODEL` only if AI drafting is enabled.
- `WORKER_API_BASE_URL` — `https://intelligence.gotitsuperstore.co.za` after the custom hostname is active.

## 3. Custom subdomain DNS

The Pages project already has `intelligence.gotitsuperstore.co.za` registered, pending the DNS record.

| Type | Host / Name | Target |
|---|---|---|
| CNAME | `intelligence` | `gotit-shopping-intelligence.pages.dev` |

Use automatic TTL. Do not change nameservers or the apex/root/`www` records for the existing mall. See [CUSTOM_DOMAIN_SETUP.md](./CUSTOM_DOMAIN_SETUP.md).

## 4. Editorial content — no retailer approval required

Apply migrations 0001–0013 to the dedicated Neon database. The welcome and 50 editorial routes include a session-only Read & Agree gate for the Terms of Use and acknowledgement of the Privacy Notice. Migration 0010 seeds three original, source-linked South African smartphone explainers. Migration 0011 adds 47 product-specific guides from the mall's curated deal pool; migrations 0012–0013 add category-specific buying checks, source records, publication status and SEO keywords. This provides 50 separate article pages plus the separate About/company-details page. The editorial path uses publicly accessible web research, original wording and analysis, source links and claim verification. It does not require retailer API credentials, merchant feeds or retailer approval. It does not copy complete articles, images or proprietary datasets, access private accounts, bypass paywalls or defeat site controls.

Retailer feeds are optional. If added later, each feed/API must have its own documented access and data-use rights. This is separate from the public-web editorial publication.

## 5. Release order

1. Apply and verify migrations 0001–0013 on the dedicated Neon database.
2. Add core Cloudflare Pages and GitHub Actions credentials.
3. Add the DNS CNAME and wait for Pages verification and TLS.
4. Dispatch the manual preview workflow with confirmation `PREVIEW`; test homepage, all three seeded insights, search, contact, privacy, terms, robots and sitemap.
5. Verify article source links, claim records, canonical metadata and noindex preview behaviour.
6. Configure Search Console and AI drafting only if desired.
7. Complete production smoke tests, then merge the consolidated PR to `main` and allow the guarded production deployment.
8. Re-check canonical URLs, sitemap, robots, Search Console and the custom hostname.

## Company identity

Got It Shopping Intelligence is operated by **Got It Superstore (Pty) Ltd**, trading through **gotitsuperstore.co.za**, CIPC registration no. **2023/224652/07**. The public Shopping Intelligence pages do not display a personal name. The existing mall root domain and its deployment remain separate and unchanged.
\n\n## Privacy launch gate\nConfirm that the Information Officer is registered with the South African Information Regulator, that the contact form routes privacy requests to the responsible person, and that Cloudflare, Neon, GitHub, Google and Formspree retention and cross-border processing settings match the published notice. The policy text does not itself establish operational compliance.\n
# Final owner setup checklist

The application code and dedicated database schema are prepared. Do not send secrets in chat or commit them to GitHub. Add them only to the named Cloudflare Pages environment or GitHub Actions secret/variable.

## 1. Cloudflare Pages — Preview and Production

Set the following server-side variables in both environments as applicable:

- `DATABASE_URL` — connection string for the dedicated Neon project `GotItShoppingIntelligence`, database `gotit_shopping`. Do not use the existing mall database.
- `WORKER_SHARED_SECRET` — long random secret. The value must exactly match the GitHub Actions secret.
- `SEARCH_CONSOLE_CLIENT_ID`
- `SEARCH_CONSOLE_CLIENT_SECRET`
- `SEARCH_CONSOLE_REFRESH_TOKEN`
- `SEARCH_CONSOLE_SITE_URL` — exact verified Search Console property for `https://intelligence.gotitsuperstore.co.za/`.

Keep the database and OAuth credentials server-side; do not expose them as public build variables.

## 2. GitHub repository — Actions secrets and variables

Repository: `fumbasiyabongajason-ux/gotitsuperstore-web`

**Secrets**
- `WORKER_SHARED_SECRET` — same value as Cloudflare Pages.
- `CLOUDFLARE_API_TOKEN` — token with the required Pages edit permissions for the isolated project.
- `MERCHANT_FEED_TOKEN` — only if the approved first feed requires bearer authentication.
- `AI_API_KEY` — only when enabling AI editorial drafting.
- `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET` — only after eBay API access is approved.

**Variables**
- `CLOUDFLARE_ACCOUNT_ID` — the connected Cloudflare account ID.
- `AI_PROVIDER` — `openai` or `gemini`, if AI drafting is enabled.
- `AI_MODEL` — exact supported model name for the chosen provider.
- `WORKER_API_BASE_URL` — `https://intelligence.gotitsuperstore.co.za` after the custom hostname is active.
- eBay marketplace/campaign settings only if that adapter is approved and used.

Do not enable optional provider adapters until their API access and data-use terms are confirmed.

## 3. Custom subdomain DNS

The Pages project already has `intelligence.gotitsuperstore.co.za` registered, pending the DNS record.

At the authoritative DNS provider, add:

| Type | Host / Name | Target |
|---|---|---|
| CNAME | `intelligence` | `gotit-shopping-intelligence.pages.dev` |

Use automatic TTL. Do not change nameservers or the apex/root/`www` records for the existing mall. See [CUSTOM_DOMAIN_SETUP.md](./CUSTOM_DOMAIN_SETUP.md).

## 4. First authorised retailer data source

The catalogue is intentionally empty. Before enabling ingestion, obtain an API/feed agreement or other documented commercial permission for at least one retailer source. Register only that source, confirm the exact product identity and price evidence, and enable it after review.

A source being publicly reachable or allowing crawlers does not by itself grant permission for commercial feed ingestion or editorial reuse. Editorial reuse has its own `editorial_use_permission` gate.

## 5. Release order

1. Add Cloudflare Preview credentials and GitHub Actions secrets/variables.
2. Add the DNS CNAME and wait for Pages verification and TLS.
3. Verify the final Search Console URL-prefix property and add its OAuth credentials.
4. Dispatch the manual preview workflow with confirmation `PREVIEW`; test homepage, search, product comparison, insights, contact, privacy, terms, robots and sitemap.
5. Register one approved retailer source, run an initial ingestion and inspect the resulting product and price evidence.
6. Enable AI drafting only after its provider credentials and editorial source permissions are ready.
7. Complete production smoke tests, then merge the consolidated PR to `main` and allow the guarded production deployment.
8. Re-check canonical URLs, sitemap, robots, Search Console and the custom hostname.

## Company identity

Got It Shopping Intelligence is a division of **Siyabonga Fumba (Pty) Ltd**, the registered company behind Got It Superstore, CIPC registration no. **2023/224652/07**. The existing mall root domain and its deployment remain separate and unchanged.

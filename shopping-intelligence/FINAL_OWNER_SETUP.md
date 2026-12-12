# Final owner setup checklist

The public Shopping Intelligence site is served through the existing Got It Superstore domain. The application remains a separate Cloudflare Worker with its own Neon database; the mall itself remains on its current Netlify deployment.

## 1. Separate application and database

- Cloudflare Worker: `gotit-shopping-intelligence`
- Worker origin: `https://gotit-shopping-intelligence.fumbasiyabongajason.workers.dev`
- Public mall path: `https://gotitsuperstore.co.za/intelligence/`
- Neon project: `GotItShoppingIntelligence` (separate from the mall and HLM).
- `DATABASE_URL` must point only to the dedicated Intelligence Neon database.
- `WORKER_SHARED_SECRET` remains server-side and must match the GitHub Actions secret.
- Search Console OAuth variables are optional and only needed when enabling Search Console reporting.

Do not expose database or OAuth credentials as public build variables.

## 2. GitHub Actions secrets and variables

Repository: `fumbasiyabongajason-ux/gotitsuperstore-web`

- `CLOUDFLARE_API_TOKEN` — required to deploy the isolated Worker.
- `CLOUDFLARE_ACCOUNT_ID` — connected Cloudflare account ID.
- `WORKER_SHARED_SECRET` — same value used by the Worker.
- `DATABASE_URL` — Cloudflare Worker secret for the dedicated Neon database.
- Optional Search Console and editorial AI credentials only when those features are deliberately enabled.

## 3. Same-domain path integration

Netlify continues serving the mall. A scoped external proxy sends only `/intelligence/*` requests to the separate Cloudflare Worker while keeping the browser URL on `gotitsuperstore.co.za`.

The expected public URLs are:

- `https://gotitsuperstore.co.za/intelligence/`
- `https://gotitsuperstore.co.za/intelligence/about/`
- `https://gotitsuperstore.co.za/intelligence/services/`
- `https://gotitsuperstore.co.za/intelligence/insights/`
- `https://gotitsuperstore.co.za/intelligence/privacy/`
- `https://gotitsuperstore.co.za/intelligence/terms/`

No subdomain, DNS record, nameserver, apex, `www`, email, or existing mall record is required. Do not change or delete the root domain configuration. The Worker origin remains available as a technical fallback.

## 4. Editorial and database setup

Apply and verify migrations 0001–0013 on the dedicated Neon database. The public welcome and research pages retain a session-only Read & Agree acknowledgement for the Terms of Use and Privacy Notice; Google sign-in is not required to read public research. Editorial publication remains evidence-gated: only approved articles with permitted source records and verified claims are exposed.

Retailer feeds, Search Console and AI drafting are optional. Do not add credentials until a feature is explicitly enabled and its data-use rights are checked.

## 5. Release checks

1. Run the isolated Intelligence CI and release preflight.
2. Deploy the Worker and verify `/intelligence/`, insights, sitemap and the South Africa fallback.
3. Add the Netlify proxy and the single post-login Intelligence Office button to the mall shop navigation.
4. Verify the mall's existing pages, login, 50-store layout and outbound retailer links remain unchanged.
5. Re-check public canonical URLs and the sitemap.

## Company identity

Got It Shopping Intelligence is operated by Got It Superstore, CIPC registration no. 2023/224652/07. The Intelligence app and its Neon database are separate from the existing mall application.

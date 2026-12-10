# Shopping Intelligence production operations

This application is isolated under `shopping-intelligence/`. It uses its dedicated Neon project and the Cloudflare Pages project `gotit-shopping-intelligence`. Do not point it at the existing Got It Superstore mall database or alter the mall deployment.

## Hosting and execution

- Website and API: Cloudflare Pages, root directory `shopping-intelligence`, build command `npm run build`, output `dist`.
- Background jobs: GitHub Actions workflow `.github/workflows/shopping-intelligence-worker.yml`, scheduled every 15 minutes after the workflow is present on the repository's default branch. Each run processes at most 20 jobs, renews active job leases through an authenticated heartbeat endpoint, and exits within a bounded runtime.
- Database: dedicated Neon project `GotItShoppingIntelligence`, database `gotit_shopping`.
- Preview: Cloudflare Pages Git integration is configured for branch previews on the isolated `shopping-intelligence/**` path. A manually confirmed preview workflow is also available if Git-connected preview creation does not run.
- Production: the Git-connected Pages project deploys from `main`. The manual production fallback workflow is restricted to `main` and requires the explicit `DEPLOY` confirmation. It must not be used to promote an unreviewed feature branch.

## Required credentials to wire before live operation

### Cloudflare Pages environment variables and secrets

Configure the following server-side values in both Preview and Production environments where applicable:

- `DATABASE_URL`: connection string for the dedicated Neon `gotit_shopping` database. Keep server-side only.
- `WORKER_SHARED_SECRET`: long random secret used by the worker API. Must match the GitHub Actions secret exactly.
- `SEARCH_CONSOLE_CLIENT_ID`
- `SEARCH_CONSOLE_CLIENT_SECRET`
- `SEARCH_CONSOLE_REFRESH_TOKEN`
- `SEARCH_CONSOLE_SITE_URL`: exact verified Search Console property for this website. Update it to the final hostname after the custom domain is chosen and verified.

### GitHub repository Actions secrets and variables

- Secret `WORKER_SHARED_SECRET`: same long random value configured in Cloudflare Pages.
- Secret `CLOUDFLARE_API_TOKEN`: Pages-edit token, required for the manual preview and production fallback workflows.
- Variable `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID, required for the manual preview and production fallback workflows.
- Secret `MERCHANT_FEED_TOKEN`: optional; only if the first approved merchant feed uses bearer authentication.

Do not put secrets in source files, build arguments, browser JavaScript, commits, issue comments or logs. Rotate a secret if it is exposed. Never paste credentials into chat.

## Retailer data permissions

Credentials are not a substitute for source permission. A source must be reviewed for its terms and access method, then explicitly marked permitted and enabled. The worker checks these flags again when claiming each job. No sample or fabricated prices should be inserted to make the dashboard look populated.

## Release gates

1. CI passes release preflight, dependency audit, Astro checks, worker syntax and adapter tests, and production build.
2. Create a preview deployment through the Git integration or the manually confirmed preview workflow; inspect `/`, `/dashboard`, `/robots.txt` and `/sitemap.xml`.
3. Configure the dedicated database and worker secrets in preview, then verify database health and a real approved source ingestion.
4. Configure Search Console OAuth and verify the exact site property; verify search, offers, comparison, price history, stock freshness and error handling against real evidence.
5. Configure production environment variables, merge the approved consolidated PR to `main`, allow Cloudflare Pages to deploy from `main`, and repeat smoke tests.
6. Connect the custom domain only after the production Pages deployment is healthy; then verify DNS, certificate/TLS, canonical URLs, sitemap, robots rules and Search Console property.

## Dashboard

`/dashboard` is a read-only aggregate view. It reports database connectivity, product/listing/price counts, active source count, queue counts and last completed ingestion. It deliberately does not expose credentials, private source configuration, job payloads or customer data. Source approval and credential changes remain server-side operations.

## Custom hostname

The Pages custom domain `intelligence.gotitsuperstore.co.za` has been registered on the Pages project. It is pending because DNS validation reports `CNAME record not set`. Add a CNAME at the authoritative DNS provider: host/name `intelligence`, target `gotit-shopping-intelligence.pages.dev`, TTL automatic. Do not change nameservers or the mall root/`www` records. Follow `CUSTOM_DOMAIN_SETUP.md` and verify TLS before changing Search Console to the final hostname.

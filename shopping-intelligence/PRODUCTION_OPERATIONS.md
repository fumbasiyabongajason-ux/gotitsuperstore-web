# Shopping Intelligence production operations

This application is isolated under `shopping-intelligence/`. It uses its dedicated Neon project and the Cloudflare Pages project `gotit-shopping-intelligence`. Do not point it at the existing Got It Superstore mall database or alter the mall deployment.

## Hosting and execution

- Website and API: Cloudflare Pages, root directory `shopping-intelligence`, build command `npm run build`, output `dist`.
- Background jobs: GitHub Actions workflow `.github/workflows/shopping-intelligence-worker.yml`, scheduled every 15 minutes. Each run processes at most 20 jobs, renews active job leases through an authenticated heartbeat endpoint, and exits within a bounded runtime.
- Database: dedicated Neon project `GotItShoppingIntelligence`, database `gotit_shopping`.
- Delivery: one consolidated GitHub PR. Cloudflare preview deployments are enabled for branches, and the isolated Pages project is configured to deploy production only from `main` after the PR is merged. The manual, explicitly confirmed Pages workflow remains available as a fallback.

## Required credentials to wire before live operation

### Cloudflare Pages environment (preview and production)

- `DATABASE_URL`: pooled or standard connection string for the dedicated Neon `gotit_shopping` database. Keep server-side only.
- `WORKER_SHARED_SECRET`: long random secret used by the worker API. Must match the GitHub Actions secret exactly.

### GitHub repository configuration

- Secret `WORKER_SHARED_SECRET`: same long random value configured in Cloudflare Pages.
- Secret `CLOUDFLARE_API_TOKEN`: token scoped to deploy the isolated Pages project.
- Variable `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID for the Pages deployment action.

Do not put secrets in source files, build arguments, browser JavaScript, commits, issue comments or logs. Rotate a secret if it is exposed. The Cloudflare API token and account ID are needed only if using the manual fallback workflow; normal Git-connected deployment uses the existing Cloudflare Pages Git integration.

## Retailer data permissions

Credentials are not a substitute for source permission. A source must be reviewed for its terms and access method, then explicitly marked permitted and enabled. The worker checks these flags again when claiming each job. Keep eBay and FX sources disabled until their approvals and settings are complete. No sample or fabricated prices should be inserted to make the dashboard look populated.

## Release gates

1. CI passes release preflight, dependency audit, Astro checks, worker syntax and adapter tests, and production build.
2. Preview deployment is inspected at both `/` and `/dashboard`.
3. Configure the dedicated database and worker secrets in preview, then verify database health and a real approved source ingestion.
4. Verify search, offers, comparison, price history, stock freshness and error handling against real evidence.
5. Configure production environment variables, merge the approved consolidated PR to `main`, allow Cloudflare Pages to deploy from `main`, and repeat smoke tests.
6. Connect the custom domain only after the Cloudflare Pages deployment and TLS validation succeed.

## Dashboard

`/dashboard` is a read-only aggregate view. It reports database connectivity, product/listing/price counts, active source count, queue counts and last completed ingestion. It deliberately does not expose credentials, private source configuration, job payloads or customer data. Source approval and credential changes remain server-side operations.

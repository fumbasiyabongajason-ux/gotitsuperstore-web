# Background worker

Node.js 22+ background process for the authenticated ingestion queue.

## Runtime environment

- `WORKER_API_BASE_URL`: deployed application origin, without a trailing slash.
- `WORKER_SHARED_SECRET`: same high-entropy secret configured on the application server.
- `WORKER_ID`: optional unique process identifier.
- `POLL_INTERVAL_MS`: optional idle polling interval (default 5000; clamped 1000–60000).
- `LEASE_SECONDS`: optional job lease (default 180; clamped 30–900).

For eBay Browse API integration, configure the variables in `worker/.env.example`.
See `ADAPTERS.md` for the adapter's approval gate and data-handling boundaries.

Run with `npm start` from this directory.

## Adapter policy

Retailer adapters must use official APIs or feeds and be reviewed against source
terms before activation. The worker rejects unsupported job types and does not
report fabricated success. Multiple worker replicas can run concurrently because
job claiming is protected by database row locks and expiring leases.

Do not deploy until the application is deployed, both worker shared secrets are
configured, the source is approved and enabled, and adapter credentials are set.

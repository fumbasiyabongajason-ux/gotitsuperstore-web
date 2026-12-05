# Background worker

Node.js 22+ background process for the authenticated ingestion queue.

## Runtime environment

- `WORKER_API_BASE_URL`: deployed application origin, without a trailing slash.
- `WORKER_SHARED_SECRET`: same high-entropy secret configured on the application server.
- `WORKER_ID`: optional unique process identifier.
- `POLL_INTERVAL_MS`: optional idle polling interval (default 5000; clamped 1000–60000).
- `LEASE_SECONDS`: optional job lease (default 180; clamped 30–900).

Run with `npm start` from this directory.

## Adapter policy

The worker intentionally starts with no retailer adapters registered. An adapter must be implemented and reviewed against a retailer's official API/feed terms before it is registered. Unknown job types fail explicitly; the worker never reports fabricated success. Multiple worker replicas can run concurrently because job claiming is protected by database row locks and expiring leases.

Do not deploy until the application is deployed, both shared secrets are configured, and at least one approved source adapter is ready.

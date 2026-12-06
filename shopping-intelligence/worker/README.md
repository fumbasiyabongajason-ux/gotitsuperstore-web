# Shopping Intelligence Worker

Node.js 22 worker for the isolated Shopping Intelligence engine.

## Runtime configuration
Copy `.env.example` into a private environment file. Configure `WORKER_API_BASE_URL`, the same long random `WORKER_SHARED_SECRET` as the Cloudflare server secret, and a unique `WORKER_ID`. Set eBay credentials and source ID only after eBay access and source terms are approved. Set `FX_SOURCE_ID` only after the Frankfurter source candidate is approved and enabled.

## Runtime
The process runs a scheduler tick, polls the authenticated queue, atomically claims one leased job at a time, executes a registered adapter, and reports success/partial/failure. Failed jobs use bounded retry delays; expired leases are reclaimed by the API.

## Registered adapters
- `ingest_feed`: eBay Browse API adapter (disabled until approved source and credentials exist).
- `refresh_exchange_rates`: Frankfurter reference-rate adapter (disabled until source approval and enablement).

Other job types intentionally fail closed until an adapter is implemented and registered. The worker never reports success for a job it did not execute.

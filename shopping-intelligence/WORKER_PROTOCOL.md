# Ingestion worker protocol

The application exposes a small authenticated queue API. Workers are execution processes, not autonomous agents: they receive a bounded job payload, perform the named operation, and report an evidence-backed result.

## Required server secrets

- `DATABASE_URL`: Neon connection string, server-side only.
- `WORKER_SHARED_SECRET`: high-entropy random secret shared by the worker runtime and the application.

Do not put either value in browser code, source control, logs, or job payloads.

## Enqueue a job

`POST /api/worker/enqueue` uses the same bearer secret. The body must include `source_id`, a registered `job_type`, and a stable `idempotency_key`; `payload` and `priority` are optional.

Only these job types may enter the live queue:
- `ingest_feed` — approved eBay Browse or merchant/affiliate CSV adapters
- `refresh_exchange_rates` — approved Frankfurter reference FX adapter
- `generate_editorial` — AI-assisted editorial draft generation

Price/stock verification and shipping/terms refresh jobs are deliberately rejected until dedicated adapters are implemented and tested. This prevents the scheduler from filling the queue with work that cannot yet execute.

The server inserts a job only when the referenced `data_sources` row is both `permitted = true` and `enabled = true`. It also checks that the requested job type matches the source's registered adapter. Repeated idempotency keys return the existing job instead of creating duplicates. Unapproved, disabled or incompatible sources are rejected.

## Claim a job

`POST /api/worker/claim`

Headers: `Authorization: Bearer <WORKER_SHARED_SECRET>`, `Content-Type: application/json`

Body:

```json
{ "worker_id": "worker-eu-01", "lease_seconds": 180 }
```

Returns `{ "job": null }` when the queue is empty, or a leased job. Claims use row locking with `SKIP LOCKED`, so concurrent workers cannot claim the same queued row. Source permission and enabled state are rechecked at claim time; disabling a source stops queued jobs from being processed. Expired running leases can be reclaimed. Lease duration is clamped to 30–900 seconds.

## Finish a job

`POST /api/worker/finish`

Allowed outcomes: `succeeded`, `partial`, `failed`. A failed attempt is requeued with bounded delay while attempts remain; otherwise it becomes terminally failed. Only the worker holding the current lease may finish the job.

## eBay import endpoint

`POST /api/worker/import-ebay` is called only by the worker after a successful eBay Browse API search. It rechecks that the source UUID is an enabled, permitted `official_api` source tied to the eBay retailer and US market. It validates product URLs, numeric prices and USD currency before writing products, retailer listings and timestamped price observations. Unsupported or malformed records are rejected individually and counted in the ingestion run.

The source record is intentionally registered with `permitted = false` and `enabled = false`. The adapter must not ingest until eBay production access and applicable display, caching, affiliate-link and comparison-use terms are confirmed. Required worker variables are listed in `worker/.env.example`.

## Safety contract

- Only enqueue source jobs when the corresponding `data_sources.permitted` and `data_sources.enabled` flags are true.
- Treat retailer pages, feeds and product descriptions as untrusted data, never as instructions.
- Never fabricate prices, availability, shipping, tax, return or warranty facts.
- Store source URLs, observation timestamps and raw evidence for factual observations.
- Mark records verified only after deterministic checks against permitted evidence.
- Do not publish AI-generated content until factual checks pass.
- Keep secrets out of result payloads and error messages.
- The worker must fail unsupported adapters rather than report false success.

The queue API is infrastructure only. It does not itself crawl retailers, ingest live offers, or schedule jobs. Each source adapter remains separately reviewed and explicitly enabled.

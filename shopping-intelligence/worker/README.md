# Shopping Intelligence Worker

Node.js 22 worker for the isolated Shopping Intelligence engine.

## Runtime configuration
Copy `.env.example` into a private environment file. Configure `WORKER_API_BASE_URL`, the same long random `WORKER_SHARED_SECRET` as the Cloudflare server secret, and a unique `WORKER_ID`. Set eBay credentials/source ID only after eBay access and source terms are approved. Set `FX_SOURCE_ID` only after the Frankfurter source candidate is approved and enabled. Set `AI_PROVIDER`, `AI_API_KEY` and `AI_MODEL` to enable editorial drafts. Set `MERCHANT_FEED_TOKEN` only for an approved feed that requires bearer authentication.

## Runtime
The process runs a scheduler tick, polls the authenticated queue, atomically claims one leased job at a time, executes a registered adapter, and reports success/partial/failure. Failed jobs use bounded retry delays; expired leases are reclaimed by the API.

## Registered adapters
- `ingest_feed`: eBay Browse API or generic approved merchant/affiliate CSV feed.
- `refresh_exchange_rates`: Frankfurter reference-rate adapter.
- `generate_editorial`: OpenAI Responses API or Gemini generateContent; drafts are saved unpublished with `needs_review` and source listing references.

Merchant CSV feeds require `configuration.adapter=merchant-csv-v1`, an approved HTTPS feed URL/host, a field map where needed, and an enabled source permission. Feed downloads are limited to 10 MB and 2,000 rows; redirects are not followed. Product URLs are restricted to the retailer's HTTPS domain. Importer verifies source permissions again before writing.

Other job types intentionally fail closed until an adapter is implemented and registered. The worker never reports success for a job it did not execute.

# Retailer adapter registry

## eBay Browse API (US)

Implementation: `src/adapters/ebay-browse.mjs`

Required runtime variables:

- `EBAY_CLIENT_ID`
- `EBAY_CLIENT_SECRET`
- `EBAY_SOURCE_ID` — UUID of the matching `data_sources` row
- `EBAY_MARKETPLACE_ID` — defaults to `EBAY_US`

The adapter uses the eBay OAuth client-credentials grant and Browse API
`GET /buy/browse/v1/item_summary/search`. It normalizes the result and posts
it to the authenticated `/api/worker/import-ebay` endpoint. That endpoint
rechecks that the source is an enabled, permitted official API source before
writing products, retailer listings and price observations.

The current database source row is deliberately **not permitted and not enabled**.
This integration cannot ingest until eBay production access, the applicable
comparison/display/caching terms, and credentials have been reviewed and the
source record is explicitly activated.

The importer stores eBay listing prices in their returned currency and currently
supports the US marketplace only. It does not infer shipping, stock status,
taxes, duties, delivery dates or warranty terms from incomplete search results.

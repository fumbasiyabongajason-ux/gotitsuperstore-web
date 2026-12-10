# Retailer adapter registry

## eBay Browse API (US)

Implementation: `src/adapters/ebay-browse.mjs`

Required runtime variables:

- `EBAY_CLIENT_ID`
- `EBAY_CLIENT_SECRET`
- `EBAY_SOURCE_ID` — UUID of the matching `data_sources` row
- `EBAY_MARKETPLACE_ID` — defaults to `EBAY_US`
- `EBAY_AFFILIATE_CAMPAIGN_ID` — optional 10-digit eBay Partner Network campaign ID
- `EBAY_AFFILIATE_REFERENCE_ID` — optional campaign sub-ID (maximum 256 characters)

The adapter uses the eBay OAuth client-credentials grant and Browse API
`GET /buy/browse/v1/item_summary/search`. If an approved eBay Partner Network
campaign ID is configured, it sends the documented affiliate context header so
eBay can return tracked item URLs. The importer accepts affiliate destinations
only when they are HTTPS URLs on an eBay domain. It normalizes the result and posts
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

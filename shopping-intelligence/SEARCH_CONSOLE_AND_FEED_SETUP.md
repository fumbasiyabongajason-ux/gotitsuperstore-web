# Search Console and live product-feed setup

This integration is isolated to Got It Shopping Intelligence. It does not change the existing mall, checkout, production database or Netlify deployment.

## Google Search Console

The app reads aggregate web-search metrics from the Google Search Console Search Analytics API. It reports clicks, impressions, CTR and average position for a 28-day window ending three days before the current date (Google data is delayed). It does not expose OAuth tokens or search-query rows to the browser.

Create or select a Google Cloud OAuth 2.0 **Web application** client and enable the Google Search Console API. Authorise the read-only scope:

`https://www.googleapis.com/auth/webmasters.readonly`

Generate a refresh token for that OAuth client with offline access. Add the four values as **Cloudflare Pages production and preview environment variables**:

- `SEARCH_CONSOLE_CLIENT_ID`
- `SEARCH_CONSOLE_CLIENT_SECRET`
- `SEARCH_CONSOLE_REFRESH_TOKEN`
- `SEARCH_CONSOLE_SITE_URL`

`SEARCH_CONSOLE_SITE_URL` must exactly match a Search Console property the Google account can access, for example `sc-domain:example.com` for a domain property or `https://example.com/` for a URL-prefix property. Use the final Shopping Intelligence domain once selected; the Pages preview URL can be used temporarily if it has been verified as a property. Never paste credentials into source files, GitHub commits, or chat.

The dashboard checks the connection through `GET /api/search-console.json`. A successful response shows aggregate totals only. A credential error means the OAuth client/refresh token needs checking; a property error means the Google account lacks access or the property URL is not an exact match.

## Live retailer product feeds

The product catalogue is intentionally not seeded with demo products. Current database checks show zero products and zero retailer listings. There are 51 registered source candidates, but zero are permitted and zero are enabled. This is a deliberate permission gate, not a failed ingestion.

The existing worker already supports an approved merchant/affiliate CSV feed using adapter `merchant-csv-v1`. A source must be explicitly approved and enabled before the scheduler/worker can ingest it. Required source configuration:

```json
{
  "adapter": "merchant-csv-v1",
  "allowed_host": "feeds.authorised-retailer.example",
  "auth_required": false,
  "field_map": {
    "sku": "sku",
    "title": "title",
    "product_url": "product_url",
    "price": "price",
    "currency": "currency",
    "gtin": "gtin",
    "brand": "brand",
    "image_url": "image_url",
    "availability": "availability",
    "affiliate_url": "affiliate_url"
  },
  "interval_minutes": 60
}
```

The source row must use `source_type` = `merchant_feed` or `affiliate_feed`, point to the retailer's authorised HTTPS feed URL, and reference the correct retailer and market. If the feed requires bearer authentication, set `auth_required` to true and add `MERCHANT_FEED_TOKEN` as a GitHub Actions repository secret for the worker. The same secret is used by the CSV adapter; use a feed endpoint that supports one shared token, or extend the adapter before connecting multiple feeds with different tokens.

CSV imports are bounded to HTTPS, an explicitly approved feed host, no redirects, 10 MB and 2,000 rows per job. Product links are validated against the retailer domain. The feed must provide genuine product identity and price/availability evidence. A source must not be enabled until its contract, API/feed terms and permitted use have been reviewed and approval has been recorded.

Do not scrape around login walls, CAPTCHAs, paywalls, bot challenges or access restrictions. A robots.txt allowance is not commercial permission. Use official APIs, affiliate feeds, merchant-provided feeds or licensed data.

## Current live-data gate

- Products: 0
- Retailer listings: 0
- Permitted sources: 0
- Enabled sources: 0

Once an authorised feed is approved and configured, run the worker workflow manually for an initial ingestion, inspect the imported products and price evidence, then enable the recurring 15-minute worker schedule. Search Console metrics and product inventory are separate integrations: connecting one does not fabricate or create the other.

## Creating the Google refresh token

1. In Google Cloud Console, enable the Search Console API and create an OAuth 2.0 Web application client.
2. Configure the OAuth consent screen and request only `https://www.googleapis.com/auth/webmasters.readonly`.
3. Open the [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/), open its settings, enable **Use your own OAuth credentials**, and enter the app client ID and secret.
4. Authorise the Google account that has access to the verified Search Console property, then exchange the code in Step 2 and copy the refresh token.
5. If the consent screen remains in Testing, refresh tokens for non-basic scopes can expire after seven days. For ongoing reporting, publish the consent configuration appropriately and complete any Google verification requirements that apply.

The property must be verified and grant access to the same Google account. Prefer a URL-prefix property for the final Shopping Intelligence hostname so the dashboard measures this site, not the entire mall domain. The property URL must exactly match the Search Console property. Do not configure the mall root property if the goal is to measure a separate Shopping Intelligence hostname.

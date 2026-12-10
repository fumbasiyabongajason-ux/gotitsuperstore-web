-- Register eBay Browse API as a candidate source only.
-- It remains disabled until production API eligibility and permitted use are confirmed.
INSERT INTO data_sources (
  retailer_id, market_id, source_type, source_name, source_url, terms_url,
  permitted, enabled, configuration
)
SELECT
  r.id,
  m.id,
  'official_api',
  'eBay Browse API (US) — pending approval',
  'https://api.ebay.com/buy/browse/v1/item_summary/search',
  'https://developer.ebay.com/api-docs/buy/buy-requirements.html',
  false,
  false,
  '{
    "adapter": "ebay-browse-v1",
    "marketplace_id": "EBAY_US",
    "approval_status": "pending",
    "credentials_required": ["EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET"],
    "activation_requirements": [
      "Confirm eBay Buy API production eligibility and terms for comparison use",
      "Configure production OAuth credentials",
      "Review permitted caching, display and affiliate-link rules"
    ]
  }'::jsonb
FROM retailers r
JOIN markets m ON m.country_code = 'US'
WHERE r.slug = 'ebay.com'
  AND NOT EXISTS (
    SELECT 1
    FROM data_sources existing
    WHERE existing.source_name = 'eBay Browse API (US) — pending approval'
  );

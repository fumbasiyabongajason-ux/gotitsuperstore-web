-- 0008: register all mall retailers as disabled source candidates.
-- Registration is not permission. No source is permitted or enabled by this migration.
INSERT INTO data_sources (
  retailer_id, market_id, source_type, source_name, source_url, terms_url,
  permitted, enabled, configuration
)
SELECT
  r.id,
  NULL,
  'partner_feed_pending',
  r.name || ' — access review pending',
  r.website_url,
  NULL,
  false,
  false,
  jsonb_build_object(
    'integration_status', 'pending_credentials_and_permission',
    'access_mode', 'partner_feed_or_licensed_api',
    'robots_txt_is_permission', false,
    'crawl_without_documented_authorization', false,
    'source_registry_version', 1
  )
FROM retailers r
WHERE NOT EXISTS (
  SELECT 1 FROM data_sources ds
  WHERE ds.retailer_id = r.id
    AND ds.configuration->>'source_registry_version' = '1'
);

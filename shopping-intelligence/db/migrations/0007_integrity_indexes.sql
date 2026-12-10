-- Integrity and query-performance safeguards for repeatable FX ingestion.
-- Frankfurter observations are timestamped at a stable UTC time per provider date.
CREATE UNIQUE INDEX IF NOT EXISTS exchange_rates_verified_observation_unique
  ON exchange_rates(base_currency, quote_currency, observed_at)
  WHERE verification_status = 'verified';
CREATE INDEX IF NOT EXISTS price_observations_verified_listing_time
  ON price_observations(listing_id, observed_at DESC)
  WHERE verification_status = 'verified';
CREATE INDEX IF NOT EXISTS retailer_listings_market_freshness
  ON retailer_listings(market_id, last_verified_at DESC)
  WHERE is_active = true;

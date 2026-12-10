-- Preserve retailer-specific affiliate destinations separately from canonical product URLs.
ALTER TABLE retailer_listings
  ADD COLUMN IF NOT EXISTS affiliate_url text;

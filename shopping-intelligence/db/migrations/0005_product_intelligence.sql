-- Product identity and evidence-backed matching foundation.
-- Additive migration: safe to apply after 0001-0004.
CREATE TABLE product_identifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  identifier_type text NOT NULL CHECK (identifier_type IN ('gtin','mpn','model','brand_model','retailer_sku')),
  normalized_value text NOT NULL,
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  evidence_url text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(identifier_type, normalized_value, product_id)
);
CREATE INDEX product_identifiers_lookup
  ON product_identifiers(identifier_type, normalized_value)
  WHERE verification_status = 'verified';
CREATE TABLE product_match_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_a_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_b_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  match_score numeric(5,4) NOT NULL CHECK (match_score >= 0 AND match_score <= 1),
  match_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (product_a_id < product_b_id),
  UNIQUE(product_a_id, product_b_id)
);
CREATE INDEX product_match_candidates_review ON product_match_candidates(status, match_score DESC, created_at);
CREATE TABLE recommendation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  market_id uuid REFERENCES markets(id) ON DELETE SET NULL,
  recommendation_type text NOT NULL CHECK (recommendation_type IN ('best_price','best_value','best_availability','best_warranty')),
  listing_id uuid REFERENCES retailer_listings(id) ON DELETE SET NULL,
  score numeric(8,4),
  explanation jsonb NOT NULL DEFAULT '{}'::jsonb,
  evidence_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
CREATE INDEX recommendation_events_lookup ON recommendation_events(product_id, market_id, generated_at DESC);
CREATE INDEX shipping_quotes_verified_lookup ON shipping_quotes(listing_id, destination_market_id, observed_at DESC) WHERE verification_status = 'verified';
CREATE INDEX return_warranty_verified_lookup ON return_warranty_terms(listing_id, market_id, observed_at DESC) WHERE verification_status = 'verified';
CREATE INDEX exchange_rates_verified_lookup ON exchange_rates(base_currency, quote_currency, observed_at DESC) WHERE verification_status = 'verified';

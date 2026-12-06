-- Global commerce and ingestion queue expansion.
-- Applied to Neon main after verification on an isolated temporary branch.

CREATE TABLE ingestion_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  job_type text NOT NULL CHECK (job_type IN ('ingest_feed','verify_price','verify_stock','refresh_shipping','refresh_terms','refresh_exchange_rates','generate_editorial')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','partial','failed','cancelled')),
  priority smallint NOT NULL DEFAULT 100,
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  locked_by text,
  lease_expires_at timestamptz,
  idempotency_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK ((status = 'running' AND locked_by IS NOT NULL AND lease_expires_at IS NOT NULL) OR status <> 'running')
);
CREATE INDEX ingestion_jobs_claim ON ingestion_jobs(status, available_at, priority, created_at);
CREATE INDEX ingestion_jobs_lease ON ingestion_jobs(status, lease_expires_at);

CREATE TABLE exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency char(3) NOT NULL,
  quote_currency char(3) NOT NULL,
  rate numeric(18,8) NOT NULL CHECK (rate > 0),
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  observed_at timestamptz NOT NULL DEFAULT now(),
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  evidence_url text,
  CHECK (base_currency <> quote_currency)
);
CREATE INDEX exchange_rates_pair_time ON exchange_rates(base_currency, quote_currency, observed_at DESC);

CREATE TABLE shipping_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES retailer_listings(id) ON DELETE CASCADE,
  destination_market_id uuid NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  shipping_service text,
  shipping_cost numeric(14,2) CHECK (shipping_cost >= 0),
  currency_code char(3),
  duties_cost numeric(14,2) CHECK (duties_cost >= 0),
  tax_cost numeric(14,2) CHECK (tax_cost >= 0),
  delivery_min_days integer CHECK (delivery_min_days >= 0),
  delivery_max_days integer,
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  evidence_url text,
  observed_at timestamptz NOT NULL DEFAULT now(),
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  raw_evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  CHECK (delivery_max_days IS NULL OR delivery_min_days IS NULL OR delivery_max_days >= delivery_min_days)
);
CREATE INDEX shipping_quotes_listing_destination_time ON shipping_quotes(listing_id, destination_market_id, observed_at DESC);

CREATE TABLE return_warranty_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES retailer_listings(id) ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  return_window_days integer CHECK (return_window_days >= 0),
  return_shipping_payer text CHECK (return_shipping_payer IN ('retailer','customer','shared','unknown')),
  warranty_months integer CHECK (warranty_months >= 0),
  warranty_provider text,
  terms_url text,
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  observed_at timestamptz NOT NULL DEFAULT now(),
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  raw_evidence jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX return_warranty_listing_market_time ON return_warranty_terms(listing_id, market_id, observed_at DESC);

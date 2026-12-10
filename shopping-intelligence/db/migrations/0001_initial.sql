-- Got It Shopping Intelligence: initial relational data model
-- Applied to the dedicated Neon project GotItShoppingIntelligence / gotit_shopping.
CREATE TABLE markets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL UNIQUE,
  country_name text NOT NULL,
  locale text NOT NULL,
  currency_code char(3) NOT NULL,
  timezone text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE retailers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  website_url text,
  logo_url text,
  home_country_code char(2),
  retailer_type text NOT NULL DEFAULT 'retailer',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE retailer_markets (
  retailer_id uuid NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  storefront_url text,
  supports_delivery boolean NOT NULL DEFAULT false,
  delivery_notes text,
  PRIMARY KEY (retailer_id, market_id)
);
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_name text NOT NULL,
  brand text,
  model_number text,
  gtin text,
  mpn text,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  description text,
  image_url text,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX products_gtin_unique ON products(gtin) WHERE gtin IS NOT NULL;
CREATE INDEX products_name_search ON products USING gin (to_tsvector('simple', canonical_name));
CREATE TABLE retailer_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
  market_id uuid NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  retailer_sku text,
  product_url text NOT NULL,
  title_at_source text NOT NULL,
  availability_status text NOT NULL DEFAULT 'unknown'
    CHECK (availability_status IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
  shipping_available boolean,
  shipping_cost numeric(14,2),
  shipping_currency char(3),
  shipping_destinations jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_verified_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (retailer_id, market_id, product_url)
);
CREATE INDEX retailer_listings_product_market ON retailer_listings(product_id, market_id);
CREATE INDEX retailer_listings_retailer_market ON retailer_listings(retailer_id, market_id);
CREATE TABLE data_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_id uuid REFERENCES retailers(id) ON DELETE SET NULL,
  market_id uuid REFERENCES markets(id) ON DELETE SET NULL,
  source_type text NOT NULL CHECK (source_type IN ('official_api','affiliate_feed','merchant_feed','permitted_crawl','manual_review')),
  source_name text NOT NULL,
  source_url text,
  terms_url text,
  permitted boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT false,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE price_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES retailer_listings(id) ON DELETE CASCADE,
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  currency_code char(3) NOT NULL,
  regular_price numeric(14,2),
  discount_percent numeric(6,3),
  observed_at timestamptz NOT NULL DEFAULT now(),
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  evidence_url text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  confidence numeric(5,4) CHECK (confidence >= 0 AND confidence <= 1),
  raw_evidence jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX price_observations_listing_time ON price_observations(listing_id, observed_at DESC);
CREATE TABLE ingestion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES data_sources(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','partial','failed','cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  records_seen integer NOT NULL DEFAULT 0,
  records_accepted integer NOT NULL DEFAULT 0,
  records_rejected integer NOT NULL DEFAULT 0,
  error_summary text,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE update_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  schedule_cron text NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  task_type text NOT NULL CHECK (task_type IN ('retailer_ingestion','price_verification','stale_data_scan','ai_content_refresh')),
  enabled boolean NOT NULL DEFAULT false,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ai_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market_id uuid REFERENCES markets(id) ON DELETE SET NULL,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  content_type text NOT NULL CHECK (content_type IN ('buying_guide','comparison_summary','category_intro','deal_roundup','faq')),
  slug text NOT NULL,
  title text NOT NULL,
  body_markdown text NOT NULL,
  locale text NOT NULL,
  model_provider text,
  model_name text,
  source_listing_ids uuid[] NOT NULL DEFAULT '{}',
  fact_check_status text NOT NULL DEFAULT 'pending'
    CHECK (fact_check_status IN ('pending','passed','failed','needs_review')),
  publication_status text NOT NULL DEFAULT 'draft'
    CHECK (publication_status IN ('draft','review','published','archived')),
  generated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (market_id, locale, slug)
);
CREATE TABLE audit_events (
  id bigserial PRIMARY KEY,
  actor_type text NOT NULL,
  actor_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_entity_time ON audit_events(entity_type, entity_id, created_at DESC);

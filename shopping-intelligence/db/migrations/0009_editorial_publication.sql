-- 0009: evidence-linked editorial publication for product, retailer and shopping research.
CREATE TABLE editorial_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market_id uuid REFERENCES markets(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  content_type text NOT NULL CHECK (content_type IN (
    'product_insight','model_comparison','buying_guide','product_news',
    'shopping_news','retailer_profile','retailer_comparison','category_trend','deal_analysis'
  )),
  title text NOT NULL,
  summary text NOT NULL,
  body_text text NOT NULL,
  locale text NOT NULL DEFAULT 'en-ZA',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','needs_review','approved','published','archived')),
  fact_check_status text NOT NULL DEFAULT 'pending' CHECK (fact_check_status IN ('pending','passed','failed','needs_review')),
  seo_title text,
  seo_description text,
  canonical_url text,
  author_name text NOT NULL DEFAULT 'Got It Shopping Intelligence',
  reviewed_by text,
  reviewed_at timestamptz,
  generated_at timestamptz,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'published' OR (fact_check_status = 'passed' AND published_at IS NOT NULL))
);
CREATE INDEX editorial_articles_publication ON editorial_articles(status, published_at DESC) WHERE status = 'published';
CREATE INDEX editorial_articles_market_type ON editorial_articles(market_id, content_type, published_at DESC);

CREATE TABLE editorial_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES editorial_articles(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  publisher text,
  source_url text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN (
    'official_product_page','retailer_feed','rss','press_release','licensed_api',
    'public_dataset','internal_search','research_document','other'
  )),
  use_permission text NOT NULL DEFAULT 'unknown' CHECK (use_permission IN (
    'unknown','link_only','metadata_only','licensed','owned','manual_approved','blocked'
  )),
  attribution_text text NOT NULL,
  source_published_at timestamptz,
  accessed_at timestamptz NOT NULL DEFAULT now(),
  source_updated_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(article_id, source_url)
);
CREATE INDEX editorial_sources_article ON editorial_sources(article_id);

CREATE TABLE editorial_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES editorial_articles(id) ON DELETE CASCADE,
  source_id uuid REFERENCES editorial_sources(id) ON DELETE SET NULL,
  claim_text text NOT NULL,
  section_label text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','verified','rejected','stale')),
  confidence numeric(5,4) CHECK (confidence >= 0 AND confidence <= 1),
  checked_at timestamptz,
  checked_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX editorial_claims_article_status ON editorial_claims(article_id, verification_status);

CREATE OR REPLACE FUNCTION enforce_editorial_publication_evidence()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'published' THEN
    IF NEW.fact_check_status <> 'passed' OR NEW.published_at IS NULL THEN
      RAISE EXCEPTION 'Editorial publication requires passed fact-check and published_at';
    END IF;
    IF EXISTS (
      SELECT 1 FROM editorial_claims c
      WHERE c.article_id = NEW.id AND c.verification_status <> 'verified'
    ) THEN
      RAISE EXCEPTION 'Editorial publication requires all recorded claims to be verified';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM editorial_sources s
      WHERE s.article_id = NEW.id
        AND s.use_permission IN ('link_only','metadata_only','licensed','owned','manual_approved')
        AND s.attribution_text <> ''
    ) THEN
      RAISE EXCEPTION 'Editorial publication requires at least one attributable, permitted source';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER editorial_publication_evidence_gate
BEFORE INSERT OR UPDATE OF status, fact_check_status, published_at
ON editorial_articles
FOR EACH ROW EXECUTE FUNCTION enforce_editorial_publication_evidence();

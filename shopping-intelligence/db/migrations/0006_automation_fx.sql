-- Scheduled automation and approved-source candidate for reference FX data.
-- The source and schedules remain disabled until source terms are reviewed and approved.
CREATE INDEX IF NOT EXISTS ingestion_jobs_queue_health ON ingestion_jobs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS ingestion_runs_source_time ON ingestion_runs(source_id, created_at DESC);
INSERT INTO data_sources (retailer_id, market_id, source_type, source_name, source_url, terms_url, permitted, enabled, configuration)
SELECT NULL, NULL, 'official_api', 'Frankfurter API (ECB reference rates)',
  'https://api.frankfurter.dev/v1/latest', 'https://www.frankfurter.app/docs/', false, false,
  jsonb_build_object('adapter','frankfurter-v1','approval_status','pending_review','requires_credentials',false)
WHERE NOT EXISTS (SELECT 1 FROM data_sources WHERE source_name = 'Frankfurter API (ECB reference rates)');
INSERT INTO update_schedules (name, schedule_cron, timezone, task_type, enabled, configuration, next_run_at)
SELECT 'Frankfurter daily reference rates', '15 16 * * 1-5', 'UTC', 'retailer_ingestion', false,
  jsonb_build_object('source_id', ds.id::text, 'adapter','frankfurter-v1', 'interval_minutes', 1440,
    'payload', jsonb_build_object('base','EUR')), NULL
FROM data_sources ds
WHERE ds.source_name = 'Frankfurter API (ECB reference rates)'
  AND NOT EXISTS (SELECT 1 FROM update_schedules WHERE name = 'Frankfurter daily reference rates');

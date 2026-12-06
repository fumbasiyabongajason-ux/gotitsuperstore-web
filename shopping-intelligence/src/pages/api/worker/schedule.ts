import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); }
  catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const sql = neon(env.databaseUrl);
  try {
    const jobs = await sql`
      WITH eligible AS (
        SELECT s.id AS schedule_id, s.task_type, s.configuration, ds.id AS source_id
        FROM update_schedules s
        JOIN data_sources ds ON ds.id::text = s.configuration->>'source_id'
          AND ds.permitted = true AND ds.enabled = true
        WHERE s.enabled = true AND s.next_run_at IS NOT NULL AND s.next_run_at <= now()
          AND s.configuration->>'source_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        ORDER BY s.next_run_at ASC FOR UPDATE OF s SKIP LOCKED LIMIT 50
      ), advanced AS (
        UPDATE update_schedules s
        SET last_run_at = now(),
            next_run_at = now() + make_interval(mins =>
              GREATEST(5, LEAST(10080,
                CASE WHEN e.configuration->>'interval_minutes' ~ '^[0-9]+$'
                  THEN (e.configuration->>'interval_minutes')::integer ELSE 60 END))),
            updated_at = now()
        FROM eligible e WHERE s.id = e.schedule_id
        RETURNING s.id, e.source_id, e.task_type, e.configuration
      ), queued AS (
        INSERT INTO ingestion_jobs (source_id, job_type, idempotency_key, payload, priority)
        SELECT a.source_id,
          CASE
            WHEN a.configuration->>'adapter' = 'frankfurter-v1' THEN 'refresh_exchange_rates'
            WHEN a.task_type = 'retailer_ingestion' THEN 'ingest_feed'
            WHEN a.task_type = 'price_verification' THEN 'verify_price'
            WHEN a.task_type = 'stale_data_scan' THEN 'verify_stock'
            WHEN a.task_type = 'ai_content_refresh' THEN 'generate_editorial'
          END,
          'schedule:' || a.id::text || ':' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MI'),
          COALESCE(a.configuration->'payload', '{}'::jsonb),
          CASE WHEN a.configuration->>'priority' ~ '^[0-9]+$'
            THEN LEAST(1000, GREATEST(1, (a.configuration->>'priority')::integer))::smallint
            ELSE 100 END
        FROM advanced a
        WHERE a.task_type IN ('retailer_ingestion','price_verification','stale_data_scan','ai_content_refresh')
        ON CONFLICT (idempotency_key) DO NOTHING
        RETURNING id, source_id, job_type, status, created_at
      )
      SELECT * FROM queued
    `;
    return Response.json({ scheduled: jobs.length, jobs }, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "Unable to schedule ingestion jobs." }, { status: 500 });
  }
};

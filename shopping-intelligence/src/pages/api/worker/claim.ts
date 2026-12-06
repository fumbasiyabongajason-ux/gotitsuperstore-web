import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); }
  catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { worker_id?: string; lease_seconds?: number };
  try { body = await request.json(); }
  catch { return Response.json({ error: "A JSON request body is required." }, { status: 400 }); }
  const workerId = body.worker_id?.trim();
  if (!workerId || workerId.length > 120) return Response.json({ error: "worker_id must contain 1–120 characters." }, { status: 400 });
  const leaseSeconds = Math.min(900, Math.max(30, Math.floor(body.lease_seconds ?? 180)));
  const sql = neon(env.databaseUrl);
  try {
    const jobs = await sql`
      WITH exhausted AS (
        UPDATE ingestion_jobs SET status='failed',
          error_summary=COALESCE(error_summary,'Worker lease expired after maximum attempts.'),
          locked_at=NULL,locked_by=NULL,lease_expires_at=NULL,completed_at=now(),updated_at=now()
        WHERE status='running' AND lease_expires_at < now() AND attempt_count >= max_attempts RETURNING id
      ), candidate AS (
        SELECT job.id FROM ingestion_jobs AS job
        JOIN data_sources AS source ON source.id = job.source_id
        WHERE job.available_at <= now() AND job.attempt_count < job.max_attempts
          AND (job.status='queued' OR (job.status='running' AND job.lease_expires_at < now()))
          AND source.permitted = true AND source.enabled = true
        ORDER BY job.priority ASC,job.available_at ASC,job.created_at ASC
        FOR UPDATE OF job SKIP LOCKED LIMIT 1
      )
      UPDATE ingestion_jobs AS job
      SET status='running',attempt_count=job.attempt_count+1,locked_at=now(),locked_by=${workerId},
        lease_expires_at=now()+make_interval(secs=>${leaseSeconds}),updated_at=now()
      FROM candidate, data_sources AS source
      LEFT JOIN retailers AS retailer ON retailer.id=source.retailer_id
      WHERE job.id=candidate.id AND source.id=job.source_id
        AND source.permitted = true AND source.enabled = true
      RETURNING job.id,job.source_id,job.job_type,job.priority,job.attempt_count,job.max_attempts,
        job.idempotency_key,job.payload,job.lease_expires_at,
        source.source_type,source.source_url,source.configuration AS source_configuration,
        retailer.website_url AS retailer_website
    `;
    return Response.json({ job: jobs[0] ?? null }, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch { return Response.json({ error: "Unable to claim a job." }, { status: 500 }); }
};

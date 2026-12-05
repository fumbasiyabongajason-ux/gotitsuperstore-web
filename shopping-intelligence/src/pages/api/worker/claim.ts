import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try {
    env = getWorkerEnvironment(locals);
  } catch {
    return new Response(JSON.stringify({ error: "Worker service is not configured." }), { status: 503 });
  }

  if (!(await isAuthorizedWorker(request, env.secret))) {
    return new Response(JSON.stringify({ error: "Unauthorized." }), { status: 401 });
  }

  let body: { worker_id?: string; lease_seconds?: number };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "A JSON request body is required." }), { status: 400 });
  }

  const workerId = body.worker_id?.trim();
  if (!workerId || workerId.length > 120) {
    return new Response(JSON.stringify({ error: "worker_id must contain 1–120 characters." }), { status: 400 });
  }
  const leaseSeconds = Math.min(900, Math.max(30, Math.floor(body.lease_seconds ?? 180)));
  const sql = neon(env.databaseUrl);

  try {
    const jobs = await sql`
      WITH exhausted AS (
        UPDATE ingestion_jobs
        SET status = 'failed',
            error_summary = COALESCE(error_summary, 'Worker lease expired after maximum attempts.'),
            locked_at = NULL,
            locked_by = NULL,
            lease_expires_at = NULL,
            completed_at = now(),
            updated_at = now()
        WHERE status = 'running'
          AND lease_expires_at < now()
          AND attempt_count >= max_attempts
        RETURNING id
      ),
      candidate AS (
        SELECT id
        FROM ingestion_jobs
        WHERE available_at <= now()
          AND attempt_count < max_attempts
          AND (
            status = 'queued'
            OR (status = 'running' AND lease_expires_at < now())
          )
        ORDER BY priority ASC, available_at ASC, created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE ingestion_jobs AS job
      SET status = 'running',
          attempt_count = job.attempt_count + 1,
          locked_at = now(),
          locked_by = ${workerId},
          lease_expires_at = now() + make_interval(secs => ${leaseSeconds}),
          updated_at = now()
      FROM candidate
      WHERE job.id = candidate.id
      RETURNING job.id, job.source_id, job.job_type, job.priority,
                job.attempt_count, job.max_attempts, job.idempotency_key,
                job.payload, job.lease_expires_at
    `;

    return new Response(JSON.stringify({ job: jobs[0] ?? null }), {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to claim a job." }), { status: 500 });
  }
};

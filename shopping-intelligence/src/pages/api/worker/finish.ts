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

  let body: {
    job_id?: string;
    worker_id?: string;
    outcome?: "succeeded" | "partial" | "failed";
    result?: Record<string, unknown>;
    error_summary?: string;
    retry_delay_seconds?: number;
  };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "A JSON request body is required." }), { status: 400 });
  }

  const { job_id: jobId, worker_id: workerId, outcome } = body;
  if (!jobId || !workerId || !["succeeded", "partial", "failed"].includes(outcome ?? "")) {
    return new Response(JSON.stringify({ error: "job_id, worker_id and a valid outcome are required." }), { status: 400 });
  }

  const retryDelay = Math.min(3600, Math.max(15, Math.floor(body.retry_delay_seconds ?? 60)));
  const result = JSON.stringify(body.result ?? {});
  const errorSummary = (body.error_summary ?? "").slice(0, 2000);
  const sql = neon(env.databaseUrl);

  try {
    const rows = await sql`
      UPDATE ingestion_jobs
      SET status = CASE
            WHEN ${outcome} = 'failed' AND attempt_count < max_attempts THEN 'queued'
            ELSE ${outcome}
          END,
          available_at = CASE
            WHEN ${outcome} = 'failed' AND attempt_count < max_attempts
              THEN now() + make_interval(secs => ${retryDelay})
            ELSE available_at
          END,
          result = ${result}::jsonb,
          error_summary = NULLIF(${errorSummary}, ''),
          locked_at = NULL,
          locked_by = NULL,
          lease_expires_at = NULL,
          completed_at = CASE
            WHEN ${outcome} = 'failed' AND attempt_count < max_attempts THEN NULL
            ELSE now()
          END,
          updated_at = now()
      WHERE id = ${jobId}::uuid
        AND status = 'running'
        AND locked_by = ${workerId}
        AND lease_expires_at > now()
      RETURNING id, status, attempt_count, max_attempts, available_at, completed_at
    `;

    if (!rows[0]) {
      return new Response(JSON.stringify({ error: "Job not found, not leased by this worker, or lease already expired." }), { status: 409 });
    }

    return new Response(JSON.stringify({ job: rows[0] }), {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to record job outcome." }), { status: 500 });
  }
};

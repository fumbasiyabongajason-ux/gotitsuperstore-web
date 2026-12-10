import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";

export const prerender = false;

// Only job types with a registered, tested handler may enter the live queue.
const allowedTypes = new Set(["ingest_feed", "refresh_exchange_rates", "generate_editorial"]);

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
    source_id?: string;
    job_type?: string;
    idempotency_key?: string;
    payload?: Record<string, unknown>;
    priority?: number;
  };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "A JSON request body is required." }), { status: 400 });
  }

  const sourceId = body.source_id?.trim();
  const jobType = body.job_type;
  const idempotencyKey = body.idempotency_key?.trim();
  if (!sourceId || !jobType || !allowedTypes.has(jobType) || !idempotencyKey || idempotencyKey.length > 240) {
    return new Response(JSON.stringify({
      error: "source_id, a registered job_type (ingest_feed, refresh_exchange_rates, generate_editorial) and an idempotency_key (1–240 chars) are required."
    }), { status: 400 });
  }

  const payload = JSON.stringify(body.payload ?? {});
  const priority = Math.min(1000, Math.max(1, Math.floor(body.priority ?? 100)));
  const sql = neon(env.databaseUrl);

  try {
    const rows = await sql`
      INSERT INTO ingestion_jobs (source_id, job_type, idempotency_key, payload, priority)
      SELECT source.id, ${jobType}, ${idempotencyKey}, ${payload}::jsonb, ${priority}
      FROM data_sources AS source
      WHERE source.id = ${sourceId}::uuid
        AND source.permitted = true
        AND source.enabled = true
        AND (
          (${jobType} = 'ingest_feed' AND source.configuration->>'adapter' IN ('ebay-browse-v1','merchant-csv-v1'))
          OR (${jobType} = 'refresh_exchange_rates' AND source.configuration->>'adapter' = 'frankfurter-v1')
          OR ${jobType} = 'generate_editorial'
        )
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id, source_id, job_type, status, priority, idempotency_key, created_at
    `;

    if (rows[0]) {
      return new Response(JSON.stringify({ created: true, job: rows[0] }), {
        status: 201,
        headers: { "content-type": "application/json", "cache-control": "no-store" }
      });
    }

    const existing = await sql`
      SELECT id, source_id, job_type, status, priority, idempotency_key, created_at
      FROM ingestion_jobs
      WHERE idempotency_key = ${idempotencyKey}
      LIMIT 1
    `;
    if (existing[0]) {
      return new Response(JSON.stringify({ created: false, duplicate: true, job: existing[0] }), {
        status: 200,
        headers: { "content-type": "application/json", "cache-control": "no-store" }
      });
    }

    return new Response(JSON.stringify({ error: "Source is missing, disabled, unapproved, or incompatible with the requested adapter." }), { status: 403 });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to enqueue the job." }), { status: 500 });
  }
};

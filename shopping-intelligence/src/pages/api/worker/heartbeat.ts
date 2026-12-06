import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../../lib/worker-auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); }
  catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });

  let body: { job_id?: string; worker_id?: string; lease_seconds?: number };
  try { body = await request.json(); }
  catch { return Response.json({ error: "A JSON request body is required." }, { status: 400 }); }

  const jobId = body.job_id?.trim();
  const workerId = body.worker_id?.trim();
  if (!jobId || !workerId || workerId.length > 120) {
    return Response.json({ error: "job_id and a valid worker_id are required." }, { status: 400 });
  }
  const leaseSeconds = Math.min(900, Math.max(30, Math.floor(body.lease_seconds ?? 180)));
  try {
    const sql = neon(env.databaseUrl);
    const rows = await sql`
      UPDATE ingestion_jobs
      SET lease_expires_at = now() + make_interval(secs => ${leaseSeconds}), updated_at = now()
      WHERE id = ${jobId}::uuid AND status = 'running'
        AND locked_by = ${workerId} AND lease_expires_at > now()
      RETURNING id, lease_expires_at
    `;
    if (!rows[0]) return Response.json({ error: "Job lease is no longer owned by this worker." }, { status: 409 });
    return Response.json({ heartbeat: "renewed", job_id: rows[0].id, lease_expires_at: rows[0].lease_expires_at }, {
      headers: { "cache-control": "no-store" }
    });
  } catch {
    return Response.json({ error: "Unable to renew worker lease." }, { status: 500 });
  }
};

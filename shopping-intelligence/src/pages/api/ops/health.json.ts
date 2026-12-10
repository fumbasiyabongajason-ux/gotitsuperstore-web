import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";

export const prerender = false;
export const GET: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); }
  catch { return Response.json({ error: "Operations health is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const sql = neon(env.databaseUrl);
    const [queue, sources, ingestion] = await Promise.all([
      sql`SELECT status, count(*)::integer AS count FROM ingestion_jobs GROUP BY status`,
      sql`SELECT count(*) FILTER (WHERE permitted AND enabled)::integer AS active,
                  count(*)::integer AS total FROM data_sources`,
      sql`SELECT max(finished_at) AS last_finished_at,
                  count(*) FILTER (WHERE status = 'failed' AND created_at >= now() - interval '24 hours')::integer AS failures_24h
           FROM ingestion_runs`
    ]);
    return Response.json({ status: "ok", checked_at: new Date().toISOString(), queue, sources: sources[0], ingestion: ingestion[0] }, {
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return Response.json({ status: "degraded", error: "Operations database checks failed." }, { status: 503 });
  }
};

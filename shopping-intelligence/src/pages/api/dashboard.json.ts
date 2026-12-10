import type { APIRoute } from "astro";
import { getDatabase } from "../../lib/db";

export const prerender = false;

// This endpoint intentionally exposes aggregate operational counts only.
// It never returns source credentials, private configuration, job payloads or customer data.
export const GET: APIRoute = async ({ locals }) => {
  try {
    const sql = getDatabase(locals);
    const [catalogue, sources, queue, markets, latestRun, editorial] = await Promise.all([
      sql`SELECT
        (SELECT count(*)::integer FROM products) AS products,
        (SELECT count(*)::integer FROM retailer_listings) AS listings,
        (SELECT count(*)::integer FROM price_observations) AS price_observations`,
      sql`SELECT count(*)::integer AS total,
        count(*) FILTER (WHERE permitted = true AND enabled = true)::integer AS active
        FROM data_sources`,
      sql`SELECT count(*) FILTER (WHERE status = 'queued')::integer AS queued,
        count(*) FILTER (WHERE status = 'running')::integer AS running,
        count(*) FILTER (WHERE status = 'failed')::integer AS failed
        FROM ingestion_jobs`,
      sql`SELECT count(*)::integer AS total FROM markets`,
      sql`SELECT max(finished_at) AS last_finished_at FROM ingestion_runs`,
      sql`SELECT count(*) FILTER (WHERE status = 'draft')::integer AS drafts,
        count(*) FILTER (WHERE status = 'needs_review')::integer AS needs_review,
        count(*) FILTER (WHERE status = 'approved')::integer AS approved,
        count(*) FILTER (WHERE status = 'published')::integer AS published
        FROM editorial_articles`
    ]);
    return Response.json({
      status: "ok",
      checkedAt: new Date().toISOString(),
      catalogue: catalogue[0],
      sources: sources[0],
      queue: queue[0],
      markets: markets[0]?.total ?? 0,
      lastIngestionAt: latestRun[0]?.last_finished_at ?? null,
      editorial: editorial[0]
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "unavailable", message: "The dashboard cannot reach the Shopping Intelligence database yet." }, {
      status: 503, headers: { "cache-control": "no-store" }
    });
  }
};

import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); } catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { source_id?: string; market_code?: string; content_type?: string; slug?: string; title?: string; body_markdown?: string; locale?: string; model_provider?: string; model_name?: string; source_listing_ids?: string[] };
  try { body = await request.json(); } catch { return Response.json({ error: "JSON body required." }, { status: 400 }); }
  const types = new Set(["buying_guide","comparison_summary","category_intro","deal_roundup","faq"]);
  if (!body.source_id || !/^[A-Z]{2}$/.test((body.market_code ?? "").toUpperCase()) ||
      !types.has(body.content_type ?? "") || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug ?? "") ||
      !body.title?.trim() || body.title.length > 180 || !body.body_markdown?.trim() || body.body_markdown.length > 30000 ||
      !Array.isArray(body.source_listing_ids) || body.source_listing_ids.length > 100 ||
      body.source_listing_ids.some(id => !UUID.test(id))) {
    return Response.json({ error: "Invalid editorial draft fields." }, { status: 400 });
  }
  const sql = neon(env.databaseUrl);
  try {
    const sources = await sql`SELECT id FROM data_sources WHERE id = ${body.source_id}::uuid AND permitted = true AND enabled = true LIMIT 1`;
    if (!sources[0]) return Response.json({ error: "Editorial source is not approved and enabled." }, { status: 403 });
    const markets = await sql`SELECT id, locale FROM markets WHERE country_code = ${body.market_code!.toUpperCase()} AND is_active = true LIMIT 1`;
    if (!markets[0]) return Response.json({ error: "Market not found." }, { status: 404 });
    const rows = await sql`
      INSERT INTO ai_content (market_id, content_type, slug, title, body_markdown, locale,
        model_provider, model_name, source_listing_ids, fact_check_status, publication_status)
      VALUES (${markets[0].id}::uuid, ${body.content_type}, ${body.slug}, ${body.title.trim()},
        ${body.body_markdown}, ${body.locale ?? markets[0].locale}, ${body.model_provider ?? null},
        ${body.model_name ?? null}, ${body.source_listing_ids}::uuid[], 'needs_review', 'draft')
      ON CONFLICT (market_id, locale, slug)
      DO UPDATE SET title = EXCLUDED.title, body_markdown = EXCLUDED.body_markdown,
        model_provider = EXCLUDED.model_provider, model_name = EXCLUDED.model_name,
        source_listing_ids = EXCLUDED.source_listing_ids, fact_check_status = 'needs_review',
        publication_status = 'draft', generated_at = now()
      WHERE ai_content.publication_status <> 'published'
      RETURNING id, title, slug, fact_check_status, publication_status, generated_at
    `;
    if (!rows[0]) return Response.json({ error: "A published article with this market/locale/slug is protected." }, { status: 409 });
    await sql`INSERT INTO audit_events (actor_type, actor_id, action, entity_type, entity_id, details)
      VALUES ('worker', ${body.source_id}, 'editorial_draft_generated', 'ai_content', ${rows[0].id},
        jsonb_build_object('content_type', ${body.content_type}, 'source_listing_count', ${body.source_listing_ids.length}))`;
    return Response.json({ draft: rows[0] }, { status: 201, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch { return Response.json({ error: "Unable to save editorial draft." }, { status: 500 }); }
};

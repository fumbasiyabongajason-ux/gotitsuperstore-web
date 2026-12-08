import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); } catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { source_id?: string; market_code?: string; content_type?: string; slug?: string; title?: string; summary?: string; body_markdown?: string; locale?: string; model_provider?: string; model_name?: string; source_listing_ids?: string[] };
  try { body = await request.json(); } catch { return Response.json({ error: "JSON body required." }, { status: 400 }); }
  const types = new Set(["buying_guide","comparison_summary","category_intro","deal_roundup","faq"]);
  if (!body.source_id || !/^[A-Z]{2}$/.test((body.market_code ?? "").toUpperCase()) ||
      !types.has(body.content_type ?? "") || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug ?? "") ||
      !body.title?.trim() || body.title.length > 180 || (body.summary !== undefined && body.summary.length > 320) || !body.body_markdown?.trim() || body.body_markdown.length > 30000 ||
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
    const articleTypes: Record<string, string> = {
      buying_guide: "buying_guide",
      comparison_summary: "model_comparison",
      category_intro: "category_trend",
      deal_roundup: "deal_analysis",
      faq: "buying_guide"
    };
    const articleType = articleTypes[body.content_type!] ?? "buying_guide";
    const articleSlug = body.market_code!.toLowerCase() + "-" + body.slug;
    const articles = await sql`
      INSERT INTO editorial_articles (market_id, slug, content_type, title, summary, body_text,
        locale, status, fact_check_status, author_name, generated_at)
      VALUES (${markets[0].id}::uuid, ${articleSlug}, ${articleType}, ${body.title.trim()},
        ${body.summary?.trim() || body.title.trim()}, ${body.body_markdown}, ${body.locale ?? markets[0].locale},
        'needs_review', 'needs_review', 'Got It Shopping Intelligence', now())
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title, summary = EXCLUDED.summary, body_text = EXCLUDED.body_text,
        content_type = EXCLUDED.content_type, locale = EXCLUDED.locale,
        status = CASE WHEN editorial_articles.status = 'published' THEN 'published' ELSE 'needs_review' END,
        fact_check_status = CASE WHEN editorial_articles.status = 'published' THEN editorial_articles.fact_check_status ELSE 'needs_review' END,
        generated_at = now()
      WHERE editorial_articles.status <> 'published'
      RETURNING id, slug, title, summary, status, fact_check_status, generated_at
    `;
    if (!articles[0]) return Response.json({ error: "A published editorial article with this slug is protected." }, { status: 409 });
    await sql`DELETE FROM editorial_claims WHERE article_id = ${articles[0].id}::uuid`;
    await sql`DELETE FROM editorial_sources WHERE article_id = ${articles[0].id}::uuid`;
    const evidenceRows = await sql`
      SELECT l.id AS listing_id, l.product_url, po.evidence_url, r.name AS retailer_name,
        po.price, po.currency_code, po.observed_at, po.verification_status, ds.source_name, ds.source_url, ds.configuration
      FROM retailer_listings l
      JOIN retailers r ON r.id = l.retailer_id
      JOIN data_sources ds ON ds.retailer_id = l.retailer_id AND ds.permitted = true AND ds.enabled = true
      LEFT JOIN LATERAL (
        SELECT price, currency_code, observed_at, evidence_url, verification_status
        FROM price_observations WHERE listing_id = l.id ORDER BY observed_at DESC LIMIT 1
      ) po ON true
      WHERE l.id = ANY(${body.source_listing_ids}::uuid[])
      ORDER BY l.id, ds.created_at DESC
    `;
    for (const evidence of evidenceRows) {
      const sourceUrl = evidence.evidence_url || evidence.product_url || evidence.source_url;
      if (!sourceUrl || !sourceUrl.toLowerCase().startsWith("https://")) continue;
      const sourceRows = await sql`
        INSERT INTO editorial_sources (article_id, source_name, publisher, source_url,
          source_type, use_permission, attribution_text, accessed_at, notes)
        VALUES (${articles[0].id}::uuid, ${evidence.retailer_name}, ${evidence.source_name},
          ${sourceUrl}, 'retailer_feed', CASE WHEN ${evidence.configuration?.editorial_use_permission ?? null} IN ('link_only','metadata_only','licensed','owned','manual_approved') THEN ${evidence.configuration?.editorial_use_permission ?? null} ELSE 'unknown' END,
          ${"Retailer listing and price evidence; verify the retailer's live offer before purchase."},
          now(), ${"Source registry: " + evidence.source_name})
        ON CONFLICT (article_id, source_url) DO NOTHING
        RETURNING id
      `;
      if (sourceRows[0] && evidence.price !== null && evidence.observed_at && evidence.verification_status === "verified") {
        await sql`
          INSERT INTO editorial_claims (article_id, source_id, claim_text, section_label, verification_status, checked_at)
          VALUES (${articles[0].id}::uuid, ${sourceRows[0].id}::uuid,
            ${evidence.retailer_name + " price observation: " + evidence.price + " " + evidence.currency_code + " at " + new Date(evidence.observed_at).toISOString()},
            'Retailer offer evidence', 'unverified', now())
        `;
      }
    }
    await sql`INSERT INTO audit_events (actor_type, actor_id, action, entity_type, entity_id, details)
      VALUES ('worker', ${body.source_id}, 'editorial_draft_generated', 'editorial_articles', ${articles[0].id},
        jsonb_build_object('content_type', ${body.content_type}, 'source_listing_count', ${body.source_listing_ids.length}))`;
    return Response.json({ draft: rows[0], article: articles[0] }, { status: 201, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch { return Response.json({ error: "Unable to save editorial draft." }, { status: 500 }); }
};

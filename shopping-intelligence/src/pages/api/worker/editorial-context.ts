import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); } catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { source_id?: string; product_id?: string; market_code?: string };
  try { body = await request.json(); } catch { return Response.json({ error: "JSON body required." }, { status: 400 }); }
  if (!body.source_id || !UUID.test(body.product_id ?? "") || !/^[A-Za-z]{2}$/.test(body.market_code ?? "")) {
    return Response.json({ error: "Approved source, product UUID and two-letter market are required." }, { status: 400 });
  }
  const sql = neon(env.databaseUrl);
  try {
    const approved = await sql`SELECT id FROM data_sources WHERE id = ${body.source_id}::uuid AND permitted = true AND enabled = true LIMIT 1`;
    if (!approved[0]) return Response.json({ error: "Editorial job source is not approved and enabled." }, { status: 403 });
    const products = await sql`
      SELECT p.id, p.canonical_name, p.brand, p.model_number, p.description, p.category_id,
        c.name AS category_name, m.id AS market_id, m.country_name AS market_name, m.locale, m.currency_code
      FROM products p CROSS JOIN markets m
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.id = ${body.product_id}::uuid AND m.country_code = ${body.market_code!.toUpperCase()} AND m.is_active = true
      LIMIT 1
    `;
    if (!products[0]) return Response.json({ error: "Product or market not found." }, { status: 404 });
    const offers = await sql`
      SELECT l.id AS listing_id, r.name AS retailer, l.product_url, l.availability_status,
        l.last_verified_at, po.price, po.currency_code, po.observed_at AS price_observed_at, po.evidence_url,
        (po.verification_status = 'verified' AND po.observed_at >= now() - interval '7 days') AS price_verified,
        (l.last_verified_at >= now() - interval '24 hours') AS stock_verified
      FROM retailer_listings l JOIN retailers r ON r.id = l.retailer_id
      LEFT JOIN LATERAL (SELECT price, currency_code, observed_at, evidence_url, verification_status
        FROM price_observations WHERE listing_id = l.id ORDER BY observed_at DESC LIMIT 1) po ON true
      JOIN markets m ON m.id = l.market_id
      WHERE l.product_id = ${body.product_id}::uuid AND m.country_code = ${body.market_code!.toUpperCase()}
        AND l.is_active = true ORDER BY r.name LIMIT 30
    `;
    return Response.json({ product: products[0], offers, listing_ids: offers.map(x => x.listing_id) }, {
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch { return Response.json({ error: "Unable to build editorial evidence context." }, { status: 500 }); }
};

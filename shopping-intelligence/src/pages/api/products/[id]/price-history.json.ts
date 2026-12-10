import type { APIRoute } from "astro";
import { getDatabase } from "../../../../lib/db";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GET: APIRoute = async ({ params, url }) => {
  const productId = params.id ?? "";
  const market = (url.searchParams.get("market") ?? "").trim().toUpperCase();
  const days = Math.min(365, Math.max(1, Number(url.searchParams.get("days") ?? 90) || 90));
  if (!UUID.test(productId)) return Response.json({ error: "A valid product ID is required." }, { status: 400 });
  if (market && !/^[A-Z]{2}$/.test(market)) return Response.json({ error: "A two-letter market code is required." }, { status: 400 });
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT l.id AS listing_id, r.name AS retailer_name, m.country_code AS market,
        po.price, po.currency_code, po.observed_at, po.evidence_url, po.confidence
      FROM retailer_listings l
      JOIN retailers r ON r.id = l.retailer_id AND r.is_active = true
      JOIN markets m ON m.id = l.market_id
      JOIN price_observations po ON po.listing_id = l.id
      WHERE l.product_id = ${productId}::uuid AND l.is_active = true
        AND (${market || null}::char(2) IS NULL OR m.country_code = ${market || null}::char(2))
        AND po.verification_status = 'verified'
        AND po.observed_at >= now() - make_interval(days => ${days})
      ORDER BY po.observed_at DESC LIMIT 1000
    `;
    return Response.json({ productId, market: market || null, days, data: rows, count: rows.length }, {
      headers: { "Cache-Control": "public, max-age=30, s-maxage=120" }
    });
  } catch {
    return Response.json({ error: "Price history is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};

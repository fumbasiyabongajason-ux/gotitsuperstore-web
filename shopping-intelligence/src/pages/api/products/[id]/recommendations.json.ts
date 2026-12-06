import type { APIRoute } from "astro";
import { getDatabase } from "../../../../lib/db";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GET: APIRoute = async ({ params, url }) => {
  const productId = params.id ?? "";
  const market = (url.searchParams.get("market") ?? "").trim().toUpperCase();
  if (!UUID.test(productId)) return Response.json({ error: "A valid product ID is required." }, { status: 400 });
  if (!/^[A-Z]{2}$/.test(market)) return Response.json({ error: "A two-letter market code is required." }, { status: 400 });
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      WITH latest AS (
        SELECT DISTINCT ON (po.listing_id) po.listing_id, po.price, po.currency_code,
          po.observed_at, po.verification_status, po.evidence_url
        FROM price_observations po ORDER BY po.listing_id, po.observed_at DESC
      ), candidates AS (
        SELECT l.id AS listing_id, r.name AS retailer_name, l.product_url, l.affiliate_url,
          l.availability_status, l.last_verified_at, p.price, p.currency_code, p.observed_at, p.evidence_url,
          m.currency_code AS market_currency,
          MIN(p.price) OVER () AS min_price, MAX(p.price) OVER () AS max_price,
          CASE WHEN l.last_verified_at >= now() - interval '24 hours' AND l.availability_status = 'in_stock' THEN 1.0
               WHEN l.last_verified_at >= now() - interval '24 hours' AND l.availability_status = 'preorder' THEN 0.5
               ELSE 0.0 END AS availability_score,
          (l.last_verified_at >= now() - interval '24 hours') AS availability_is_current
        FROM retailer_listings l
        JOIN retailers r ON r.id = l.retailer_id AND r.is_active = true
        JOIN markets m ON m.id = l.market_id AND m.country_code = ${market}
        JOIN latest p ON p.listing_id = l.id
        WHERE l.product_id = ${productId}::uuid AND l.is_active = true
          AND p.verification_status = 'verified' AND p.observed_at >= now() - interval '7 days'
          AND p.currency_code = m.currency_code
      )
      SELECT listing_id, retailer_name, product_url, affiliate_url, availability_status, availability_is_current,
        price, currency_code, observed_at, evidence_url,
        ROUND((CASE WHEN max_price = min_price THEN 1.0
          ELSE (max_price - price) / NULLIF(max_price - min_price, 0) END * 70
          + availability_score * 30)::numeric, 2) AS recommendation_score,
        jsonb_build_object('price_weight',70,'availability_weight',30,
          'price_reason','Current verified price in destination market currency',
          'availability_reason',CASE WHEN availability_is_current THEN availability_status ELSE 'unknown_or_stale' END) AS explanation
      FROM candidates ORDER BY recommendation_score DESC, price ASC LIMIT 50
    `;
    return Response.json({ productId, market,
      methodology: "70% relative verified price and 30% recently verified availability. Prices must be current and in the destination currency; stock status older than 24 hours is treated as unknown.",
      data: rows, count: rows.length }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=120" } });
  } catch {
    return Response.json({ error: "Product recommendations are temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};

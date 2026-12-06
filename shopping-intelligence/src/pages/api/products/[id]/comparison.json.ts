import type { APIRoute } from "astro";
import { getDatabase } from "../../../../lib/db";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GET: APIRoute = async ({ params, url }) => {
  const productId = params.id ?? "";
  const market = (url.searchParams.get("market") ?? "").trim().toUpperCase();
  if (!UUID.test(productId)) return Response.json({ error: "A valid product ID is required." }, { status: 400 });
  if (!/^[A-Z]{2}$/.test(market)) return Response.json({ error: "A two-letter destination market is required." }, { status: 400 });
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql.query(
      `SELECT l.id AS listing_id, r.name AS retailer_name, l.product_url, l.affiliate_url, l.title_at_source, l.availability_status, m.country_code AS retailer_market, m.currency_code AS market_currency, p.price, p.currency_code AS price_currency, p.observed_at, p.evidence_url, (p.verification_status = 'verified' AND p.observed_at >= now() - interval '7 days') AS price_is_current_verified, CASE WHEN p.verification_status = 'verified' AND p.observed_at >= now() - interval '7 days' THEN p.price ELSE NULL END AS comparable_price, CASE WHEN p.id IS NULL THEN 'price_missing' WHEN p.verification_status <> 'verified' THEN 'price_unverified' WHEN p.observed_at < now() - interval '7 days' THEN 'price_stale' WHEN p.currency_code <> m.currency_code THEN 'currency_conversion_required' ELSE 'verified_price' END AS comparison_status FROM retailer_listings l JOIN retailers r ON r.id = l.retailer_id AND r.is_active = true JOIN markets m ON m.id = l.market_id LEFT JOIN LATERAL (SELECT po.id, po.price, po.currency_code, po.observed_at, po.evidence_url, po.verification_status FROM price_observations po WHERE po.listing_id = l.id ORDER BY po.observed_at DESC LIMIT 1) p ON true WHERE l.product_id = $1::uuid AND l.is_active = true AND m.country_code = $2 ORDER BY comparable_price ASC NULLS LAST, r.name ASC LIMIT 100`,
      [productId, market]
    );
    return Response.json({ productId, market, data: rows, count: rows.length }, { headers: { "Cache-Control": "public, max-age=15, s-maxage=60" } });
  } catch {
    return Response.json({ error: "Product comparison is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};
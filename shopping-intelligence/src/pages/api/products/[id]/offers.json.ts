import type { APIRoute } from "astro";
import { getDatabase } from "../../../../lib/db";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const GET: APIRoute = async ({ params, url }) => {
  const productId = params.id ?? "";
  const marketCode = (url.searchParams.get("market") ?? "").trim().toUpperCase();

  if (!UUID_PATTERN.test(productId)) {
    return Response.json({ error: "A valid product ID is required." }, { status: 400 });
  }
  if (marketCode && !/^[A-Z]{2}$/.test(marketCode)) {
    return Response.json({ error: "Market must be a two-letter country code." }, { status: 400 });
  }

  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT
        l.id AS listing_id,
        r.name AS retailer_name,
        r.website_url AS retailer_website,
        l.product_url,
        l.affiliate_url,
        l.title_at_source,
        l.availability_status,
        l.shipping_available,
        l.shipping_cost,
        l.shipping_currency,
        l.shipping_destinations,
        m.country_code AS market_code,
        m.country_name AS market_name,
        m.currency_code AS market_currency,
        latest.price AS observed_price,
        latest.currency_code AS observed_currency,
        latest.observed_at,
        latest.verification_status AS observed_verification,
        latest.evidence_url,
        CASE
          WHEN latest.id IS NULL THEN 'no_observation'
          WHEN latest.verification_status <> 'verified' THEN 'unverified'
          WHEN latest.observed_at < now() - interval '7 days' THEN 'stale'
          ELSE 'verified'
        END AS price_status,
        CASE
          WHEN latest.verification_status = 'verified'
           AND latest.observed_at >= now() - interval '7 days'
          THEN latest.price
          ELSE NULL
        END AS current_price,
        CASE
          WHEN latest.verification_status = 'verified'
           AND latest.observed_at >= now() - interval '7 days'
          THEN latest.currency_code
          ELSE NULL
        END AS current_currency
      FROM retailer_listings l
      JOIN retailers r ON r.id = l.retailer_id
      JOIN markets m ON m.id = l.market_id
      LEFT JOIN LATERAL (
        SELECT po.id, po.price, po.currency_code, po.observed_at,
               po.verification_status, po.evidence_url
        FROM price_observations po
        WHERE po.listing_id = l.id
        ORDER BY po.observed_at DESC
        LIMIT 1
      ) latest ON true
      WHERE l.product_id = ${productId}::uuid
        AND l.is_active = true
        AND r.is_active = true
        AND (${marketCode || null}::char(2) IS NULL OR m.country_code = ${marketCode || null}::char(2))
      ORDER BY
        CASE WHEN latest.verification_status = 'verified'
          AND latest.observed_at >= now() - interval '7 days' THEN 0 ELSE 1 END,
        current_price ASC NULLS LAST,
        r.name ASC
      LIMIT 100
    `;
    return Response.json(
      { productId, market: marketCode || null, data: rows, count: rows.length },
      { headers: { "Cache-Control": "public, max-age=15, s-maxage=60" } }
    );
  } catch {
    return Response.json(
      { error: "Product offers are temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

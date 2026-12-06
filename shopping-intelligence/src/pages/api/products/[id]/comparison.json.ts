import type { APIRoute } from "astro";
import { getDatabase } from "../../../../lib/db";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GET: APIRoute = async ({ params, url }) => {
  const productId = params.id ?? "";
  const marketCode = (url.searchParams.get("market") ?? "").trim().toUpperCase();
  if (!UUID_PATTERN.test(productId)) return Response.json({ error: "A valid product ID is required." }, { status: 400 });
  if (!/^[A-Z]{2}$/.test(marketCode)) return Response.json({ error: "A two-letter destination market is required." }, { status: 400 });
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql\`
      WITH destination AS (
        SELECT id, country_code, currency_code FROM markets
        WHERE country_code = \${marketCode} AND is_active = true LIMIT 1
      ), latest_price AS (
        SELECT DISTINCT ON (po.listing_id) po.listing_id, po.price, po.currency_code, po.observed_at, po.verification_status, po.evidence_url
        FROM price_observations po ORDER BY po.listing_id, po.observed_at DESC
      ), latest_shipping AS (
        SELECT DISTINCT ON (sq.listing_id, sq.destination_market_id) sq.listing_id, sq.destination_market_id,
          sq.shipping_cost, sq.currency_code, sq.duties_cost, sq.tax_cost, sq.observed_at, sq.verification_status,
          sq.evidence_url, sq.delivery_min_days, sq.delivery_max_days
        FROM shipping_quotes sq ORDER BY sq.listing_id, sq.destination_market_id, sq.observed_at DESC
      ), latest_terms AS (
        SELECT DISTINCT ON (rwt.listing_id, rwt.market_id) rwt.listing_id, rwt.market_id,
          rwt.return_window_days, rwt.return_shipping_payer, rwt.warranty_months, rwt.warranty_provider,
          rwt.terms_url, rwt.observed_at, rwt.verification_status
        FROM return_warranty_terms rwt ORDER BY rwt.listing_id, rwt.market_id, rwt.observed_at DESC
      )
      SELECT l.id AS listing_id, r.name AS retailer_name, r.website_url AS retailer_website,
        l.product_url, l.affiliate_url, l.title_at_source, l.availability_status,
        m.country_code AS retailer_market, m.currency_code AS retailer_currency,
        d.country_code AS destination_market, d.currency_code AS destination_currency,
        lp.price, lp.currency_code AS price_currency, lp.observed_at AS price_observed_at,
        lp.evidence_url AS price_evidence_url,
        (lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days') AS price_is_current_verified,
        ls.shipping_cost, ls.currency_code AS shipping_currency, ls.duties_cost, ls.tax_cost,
        ls.observed_at AS shipping_observed_at, ls.evidence_url AS shipping_evidence_url,
        (ls.verification_status = 'verified' AND ls.observed_at >= now() - interval '7 days') AS shipping_is_current_verified,
        ls.delivery_min_days, ls.delivery_max_days,
        lt.return_window_days, lt.return_shipping_payer, lt.warranty_months, lt.warranty_provider,
        lt.terms_url, lt.observed_at AS terms_observed_at,
        (lt.verification_status = 'verified' AND lt.observed_at >= now() - interval '90 days') AS terms_are_current_verified,
        CASE
          WHEN lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days'
            AND lp.currency_code = d.currency_code
            AND ls.verification_status = 'verified' AND ls.observed_at >= now() - interval '7 days'
            AND ls.currency_code = d.currency_code
          THEN lp.price + COALESCE(ls.shipping_cost, 0) + COALESCE(ls.duties_cost, 0) + COALESCE(ls.tax_cost, 0)
          ELSE NULL
        END AS verified_landed_total,
        CASE
          WHEN lp.listing_id IS NULL THEN 'price_missing'
          WHEN lp.currency_code <> d.currency_code THEN 'currency_conversion_required'
          WHEN lp.verification_status <> 'verified' OR lp.observed_at < now() - interval '7 days' THEN 'price_unverified_or_stale'
          WHEN ls.listing_id IS NULL THEN 'shipping_quote_missing'
          WHEN ls.verification_status <> 'verified' OR ls.observed_at < now() - interval '7 days' THEN 'shipping_quote_unverified_or_stale'
          WHEN ls.currency_code <> d.currency_code THEN 'shipping_currency_conversion_required'
          ELSE 'comparable_total'
        END AS comparison_status
      FROM retailer_listings l
      JOIN retailers r ON r.id = l.retailer_id AND r.is_active = true
      JOIN markets m ON m.id = l.market_id
      CROSS JOIN destination d
      LEFT JOIN latest_price lp ON lp.listing_id = l.id
      LEFT JOIN latest_shipping ls ON ls.listing_id = l.id AND ls.destination_market_id = d.id
      LEFT JOIN latest_terms lt ON lt.listing_id = l.id AND lt.market_id = d.id
      WHERE l.product_id = \${productId}::uuid AND l.is_active = true
      ORDER BY verified_landed_total ASC NULLS LAST, r.name ASC
      LIMIT 100
    \`;
    if (!rows.length) {
      const markets = await sql\`SELECT id FROM markets WHERE country_code = \${marketCode} AND is_active = true LIMIT 1\`;
      if (!markets.length) return Response.json({ error: "The requested destination market is not supported." }, { status: 404 });
    }
    return Response.json({ productId, destinationMarket: marketCode, data: rows, count: rows.length }, {
      headers: { "Cache-Control": "public, max-age=15, s-maxage=60" }
    });
  } catch {
    return Response.json({ error: "Product comparison is temporarily unavailable." }, {
      status: 503, headers: { "Cache-Control": "no-store" }
    });
  }
};

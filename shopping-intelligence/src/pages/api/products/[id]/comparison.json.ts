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
    const rows = await sql`
      WITH destination AS (
        SELECT id, country_code, currency_code FROM markets WHERE country_code = ${market} AND is_active = true LIMIT 1
      ), latest_price AS (
        SELECT DISTINCT ON (po.listing_id) po.listing_id, po.price, po.currency_code, po.observed_at, po.verification_status, po.evidence_url
        FROM price_observations po ORDER BY po.listing_id, po.observed_at DESC
      ), latest_shipping AS (
        SELECT DISTINCT ON (sq.listing_id, sq.destination_market_id) sq.listing_id, sq.destination_market_id,
          sq.shipping_cost, sq.currency_code, sq.duties_cost, sq.tax_cost, sq.observed_at, sq.verification_status,
          sq.evidence_url, sq.delivery_min_days, sq.delivery_max_days
        FROM shipping_quotes sq ORDER BY sq.listing_id, sq.destination_market_id, sq.observed_at DESC
      ), latest_terms AS (
        SELECT DISTINCT ON (t.listing_id, t.market_id) t.listing_id, t.market_id, t.return_window_days,
          t.return_shipping_payer, t.warranty_months, t.warranty_provider, t.terms_url, t.observed_at, t.verification_status
        FROM return_warranty_terms t ORDER BY t.listing_id, t.market_id, t.observed_at DESC
      )
      SELECT l.id AS listing_id, r.name AS retailer_name, l.product_url, l.affiliate_url, l.title_at_source,
        l.availability_status, l.last_verified_at, (l.last_verified_at >= now() - interval '24 hours') AS availability_is_current,
        m.country_code AS retailer_market, d.country_code AS destination_market, d.currency_code AS destination_currency,
        lp.price, lp.currency_code AS price_currency, lp.observed_at AS price_observed_at, lp.evidence_url AS price_evidence_url,
        (lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days') AS price_is_current_verified,
        CASE WHEN lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days'
          AND lp.currency_code = d.currency_code THEN lp.price
          WHEN lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days'
          THEN lp.price * COALESCE(fx_price_direct.rate, 1 / NULLIF(fx_price_inverse.rate, 0))
          ELSE NULL END AS verified_price_in_destination_currency,
        ls.shipping_cost, ls.currency_code AS shipping_currency, ls.duties_cost, ls.tax_cost,
        ls.observed_at AS shipping_observed_at, ls.evidence_url AS shipping_evidence_url,
        (ls.verification_status = 'verified' AND ls.observed_at >= now() - interval '7 days') AS shipping_is_current_verified,
        ls.delivery_min_days, ls.delivery_max_days,
        lt.return_window_days, lt.return_shipping_payer, lt.warranty_months, lt.warranty_provider,
        lt.terms_url, lt.observed_at AS terms_observed_at,
        (lt.verification_status = 'verified' AND lt.observed_at >= now() - interval '90 days') AS terms_are_current_verified,
        CASE
          WHEN lp.listing_id IS NULL THEN 'price_missing'
          WHEN lp.verification_status <> 'verified' OR lp.observed_at < now() - interval '7 days' THEN 'price_unverified_or_stale'
          WHEN lp.currency_code <> d.currency_code AND fx_price_direct.rate IS NULL AND fx_price_inverse.rate IS NULL THEN 'price_fx_missing'
          WHEN ls.listing_id IS NULL THEN 'shipping_quote_missing'
          WHEN ls.verification_status <> 'verified' OR ls.observed_at < now() - interval '7 days' THEN 'shipping_quote_unverified_or_stale'
          WHEN ls.shipping_cost IS NULL THEN 'shipping_cost_unknown'
          WHEN ls.currency_code IS NULL THEN 'shipping_currency_unknown'
          WHEN ls.duties_cost IS NULL OR ls.tax_cost IS NULL THEN 'duties_or_tax_unknown'
          WHEN ls.currency_code <> d.currency_code AND fx_ship_direct.rate IS NULL AND fx_ship_inverse.rate IS NULL THEN 'shipping_fx_missing'
          ELSE 'landed_cost_evidence_available'
        END AS comparison_status,
        CASE
          WHEN lp.verification_status = 'verified' AND lp.observed_at >= now() - interval '7 days'
            AND (lp.currency_code = d.currency_code OR fx_price_direct.rate IS NOT NULL OR fx_price_inverse.rate IS NOT NULL)
            AND ls.verification_status = 'verified' AND ls.observed_at >= now() - interval '7 days'
            AND ls.shipping_cost IS NOT NULL AND ls.currency_code IS NOT NULL
            AND ls.duties_cost IS NOT NULL AND ls.tax_cost IS NOT NULL
            AND (ls.currency_code = d.currency_code OR fx_ship_direct.rate IS NOT NULL OR fx_ship_inverse.rate IS NOT NULL)
          THEN lp.price * CASE WHEN lp.currency_code = d.currency_code THEN 1
            ELSE COALESCE(fx_price_direct.rate, 1 / NULLIF(fx_price_inverse.rate,0)) END
            + (ls.shipping_cost + ls.duties_cost + ls.tax_cost)
            * CASE WHEN ls.currency_code = d.currency_code THEN 1
              ELSE COALESCE(fx_ship_direct.rate, 1 / NULLIF(fx_ship_inverse.rate,0)) END
          ELSE NULL END AS verified_landed_total
      FROM retailer_listings l
      JOIN retailers r ON r.id = l.retailer_id AND r.is_active = true
      JOIN markets m ON m.id = l.market_id
      CROSS JOIN destination d
      LEFT JOIN latest_price lp ON lp.listing_id = l.id
      LEFT JOIN latest_shipping ls ON ls.listing_id = l.id AND ls.destination_market_id = d.id
      LEFT JOIN latest_terms lt ON lt.listing_id = l.id AND lt.market_id = d.id
      LEFT JOIN LATERAL (
        SELECT rate FROM exchange_rates WHERE base_currency = lp.currency_code AND quote_currency = d.currency_code
          AND verification_status = 'verified' AND observed_at >= now() - interval '48 hours' ORDER BY observed_at DESC LIMIT 1
      ) fx_price_direct ON true
      LEFT JOIN LATERAL (
        SELECT rate FROM exchange_rates WHERE base_currency = d.currency_code AND quote_currency = lp.currency_code
          AND verification_status = 'verified' AND observed_at >= now() - interval '48 hours' ORDER BY observed_at DESC LIMIT 1
      ) fx_price_inverse ON true
      LEFT JOIN LATERAL (
        SELECT rate FROM exchange_rates WHERE base_currency = ls.currency_code AND quote_currency = d.currency_code
          AND verification_status = 'verified' AND observed_at >= now() - interval '48 hours' ORDER BY observed_at DESC LIMIT 1
      ) fx_ship_direct ON true
      LEFT JOIN LATERAL (
        SELECT rate FROM exchange_rates WHERE base_currency = d.currency_code AND quote_currency = ls.currency_code
          AND verification_status = 'verified' AND observed_at >= now() - interval '48 hours' ORDER BY observed_at DESC LIMIT 1
      ) fx_ship_inverse ON true
      WHERE l.product_id = ${productId}::uuid AND l.is_active = true
      ORDER BY verified_landed_total ASC NULLS LAST, verified_price_in_destination_currency ASC NULLS LAST, r.name ASC
      LIMIT 100
    `;
    if (!rows.length) {
      const markets = await sql`SELECT id FROM markets WHERE country_code = ${market} AND is_active = true LIMIT 1`;
      if (!markets.length) return Response.json({ error: "The requested destination market is not supported." }, { status: 404 });
    }
    return Response.json({ productId, destinationMarket: market, destinationCurrency: rows[0]?.destination_currency ?? null,
      methodology: "Landed totals are ranked only when current verified prices, shipping, duties, taxes and fresh FX conversions are all available. Return and warranty terms are displayed separately when verified. Otherwise evidence gaps are labelled and totals are withheld.",
      data: rows, count: rows.length }, { headers: { "Cache-Control": "public, max-age=15, s-maxage=60" } });
  } catch {
    return Response.json({ error: "Product comparison is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};

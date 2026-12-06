import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";

export const prerender = false;

type EbayItem = {
  item_id?: string;
  title?: string;
  product_url?: string;
  affiliate_url?: string | null;
  price?: string | number;
  currency?: string;
  gtin?: string | null;
  image_url?: string | null;
  brand?: string | null;
  condition?: string | null;
  seller?: string | null;
  buying_options?: string[];
};

const isGtin = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^(?:\d{8}|\d{12,14})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const checkDigit = digits.pop()!;
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === checkDigit;
};

const isEbayUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "ebay.com" || url.hostname.endsWith(".ebay.com"));
  } catch {
    return false;
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try {
    env = getWorkerEnvironment(locals);
  } catch {
    return new Response(JSON.stringify({ error: "Worker service is not configured." }), { status: 503 });
  }
  if (!(await isAuthorizedWorker(request, env.secret))) {
    return new Response(JSON.stringify({ error: "Unauthorized." }), { status: 401 });
  }

  let body: { source_id?: string; marketplace_id?: string; items?: EbayItem[] };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "A JSON request body is required." }), { status: 400 });
  }
  if (!body.source_id || body.marketplace_id !== "EBAY_US" || !Array.isArray(body.items) || body.items.length > 50) {
    return new Response(JSON.stringify({ error: "A registered source, EBAY_US marketplace and at most 50 items are required." }), { status: 400 });
  }

  const sql = neon(env.databaseUrl);
  try {
    const sources = await sql`
      SELECT ds.id, ds.retailer_id, ds.market_id
      FROM data_sources ds
      JOIN retailers r ON r.id = ds.retailer_id
      JOIN markets m ON m.id = ds.market_id
      WHERE ds.id = ${body.source_id}::uuid
        AND ds.source_type = 'official_api'
        AND ds.permitted = true
        AND ds.enabled = true
        AND r.slug = 'ebay.com'
        AND m.country_code = 'US'
      LIMIT 1
    `;
    const source = sources[0];
    if (!source) {
      return new Response(JSON.stringify({ error: "The eBay source is not approved and enabled for ingestion." }), { status: 403 });
    }

    const runRows = await sql`
      INSERT INTO ingestion_runs (source_id, status, started_at)
      VALUES (${body.source_id}::uuid, 'running', now())
      RETURNING id
    `;
    const runId = runRows[0].id;
    let accepted = 0;
    let rejected = 0;

    for (const item of body.items) {
      const title = typeof item.title === "string" ? item.title.trim().slice(0, 500) : "";
      const productUrl = item.product_url;
      const price = Number(item.price);
      const currency = typeof item.currency === "string" ? item.currency.toUpperCase() : "";
      if (!title || !isEbayUrl(productUrl) || !Number.isFinite(price) || price < 0 || currency !== "USD" || typeof item.item_id !== "string") {
        rejected += 1;
        continue;
      }

      try {
        const affiliateUrl = isEbayUrl(item.affiliate_url) ? item.affiliate_url : null;
        let productId: string | undefined;
        const gtin = isGtin(item.gtin) ? item.gtin : null;
        if (gtin) {
          const products = await sql`
            INSERT INTO products (canonical_name, brand, gtin, image_url, attributes)
            VALUES (${title}, ${item.brand ?? null}, ${gtin}, ${item.image_url ?? null},
              jsonb_build_object('source', 'ebay_browse_api', 'item_id', ${item.item_id}))
            ON CONFLICT (gtin) WHERE gtin IS NOT NULL
            DO UPDATE SET
              canonical_name = EXCLUDED.canonical_name,
              brand = COALESCE(EXCLUDED.brand, products.brand),
              image_url = COALESCE(EXCLUDED.image_url, products.image_url),
              updated_at = now()
            RETURNING id
          `;
          productId = products[0]?.id;
        } else {
          const existing = await sql`
            SELECT product_id FROM retailer_listings
            WHERE retailer_id = ${source.retailer_id}::uuid
              AND market_id = ${source.market_id}::uuid
              AND product_url = ${productUrl}
            LIMIT 1
          `;
          productId = existing[0]?.product_id;
          if (!productId) {
            const products = await sql`
              INSERT INTO products (canonical_name, brand, image_url, attributes)
              VALUES (${title}, ${item.brand ?? null}, ${item.image_url ?? null},
                jsonb_build_object('source', 'ebay_browse_api', 'item_id', ${item.item_id}))
              RETURNING id
            `;
            productId = products[0].id;
          }
        }

        const listings = await sql`
          INSERT INTO retailer_listings (
            retailer_id, market_id, product_id, retailer_sku, product_url, affiliate_url,
            title_at_source, availability_status, last_verified_at
          )
          VALUES (
            ${source.retailer_id}::uuid, ${source.market_id}::uuid, ${productId}::uuid,
            ${item.item_id}, ${productUrl}, ${affiliateUrl}, ${title}, 'unknown', now()
          )
          ON CONFLICT (retailer_id, market_id, product_url)
          DO UPDATE SET
            product_id = EXCLUDED.product_id,
            affiliate_url = COALESCE(EXCLUDED.affiliate_url, retailer_listings.affiliate_url),
            title_at_source = EXCLUDED.title_at_source,
            last_verified_at = now(),
            updated_at = now()
          RETURNING id
        `;
        if (gtin) {
          await sql`
            INSERT INTO product_identifiers (product_id, identifier_type, normalized_value, source_id, evidence_url, verification_status)
            VALUES (${productId}::uuid, 'gtin', ${gtin}, ${body.source_id}::uuid, ${productUrl}, 'verified')
            ON CONFLICT (identifier_type, normalized_value, product_id)
            DO UPDATE SET source_id = EXCLUDED.source_id, evidence_url = EXCLUDED.evidence_url,
              verification_status = 'verified', updated_at = now()
          `;
        }
        await sql`
          INSERT INTO product_identifiers (product_id, identifier_type, normalized_value, source_id, evidence_url, verification_status)
          VALUES (${productId}::uuid, 'retailer_sku', ${"ebay:" + item.item_id}, ${body.source_id}::uuid, ${productUrl}, 'verified')
          ON CONFLICT (identifier_type, normalized_value, product_id)
          DO UPDATE SET source_id = EXCLUDED.source_id, evidence_url = EXCLUDED.evidence_url,
            verification_status = 'verified', updated_at = now()
        `;

        await sql`
          INSERT INTO price_observations (
            listing_id, price, currency_code, observed_at, source_id,
            evidence_url, verification_status, confidence, raw_evidence
          )
          VALUES (
            ${listings[0].id}::uuid, ${price}, 'USD', now(), ${body.source_id}::uuid,
            ${productUrl}, 'verified', 0.97,
            jsonb_build_object(
              'provider', 'ebay_browse_api',
              'item_id', ${item.item_id},
              'condition', ${item.condition ?? null},
              'seller', ${item.seller ?? null},
              'buying_options', ${JSON.stringify(item.buying_options ?? [])}::jsonb,
              'affiliate_url', ${affiliateUrl}
            )
          )
        `;
        accepted += 1;
      } catch {
        rejected += 1;
      }
    }

    const finalStatus = rejected === 0 ? "succeeded" : accepted > 0 ? "partial" : "failed";
    await sql`
      UPDATE ingestion_runs
      SET status = ${finalStatus},
          finished_at = now(),
          records_seen = ${body.items.length},
          records_accepted = ${accepted},
          records_rejected = ${rejected},
          metrics = jsonb_build_object('marketplace_id', 'EBAY_US')
      WHERE id = ${runId}::uuid
    `;
    return new Response(JSON.stringify({ run_id: runId, accepted, rejected, seen: body.items.length }), {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to import eBay results." }), { status: 500 });
  }
};

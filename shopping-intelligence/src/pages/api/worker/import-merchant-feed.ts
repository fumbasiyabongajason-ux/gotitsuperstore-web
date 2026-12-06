import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
type FeedItem = { sku?: string; title?: string; product_url?: string; price?: string | number; currency?: string; gtin?: string; brand?: string; image_url?: string; availability?: string; affiliate_url?: string; };
const GTIN = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^(?:\d{8}|\d{12,14})$/.test(value)) return false;
  const digits = [...value].map(Number), check = digits.pop()!;
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === check;
};
function safeRetailerUrl(value: unknown, retailerWebsite: string): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const parsed = new URL(value), retailer = new URL(retailerWebsite);
    return parsed.protocol === "https:" && (parsed.hostname === retailer.hostname || parsed.hostname.endsWith(`.${retailer.hostname}`));
  } catch { return false; }
}
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); } catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { source_id?: string; items?: FeedItem[] };
  try { body = await request.json(); } catch { return Response.json({ error: "JSON request body required." }, { status: 400 }); }
  if (!body.source_id || !Array.isArray(body.items) || body.items.length > 2000) return Response.json({ error: "A source ID and at most 2,000 feed rows are required." }, { status: 400 });
  const sql = neon(env.databaseUrl);
  try {
    const sources = await sql`
      SELECT ds.id, ds.retailer_id, ds.market_id, ds.source_type, ds.configuration,
        r.website_url, m.currency_code
      FROM data_sources ds JOIN retailers r ON r.id = ds.retailer_id JOIN markets m ON m.id = ds.market_id
      WHERE ds.id = ${body.source_id}::uuid AND ds.permitted = true AND ds.enabled = true
        AND ds.source_type IN ('merchant_feed','affiliate_feed')
        AND ds.configuration->>'adapter' = 'merchant-csv-v1' LIMIT 1
    `;
    const source = sources[0];
    if (!source) return Response.json({ error: "Merchant feed source is not approved, enabled or configured for this adapter." }, { status: 403 });
    const runs = await sql`INSERT INTO ingestion_runs (source_id,status,started_at) VALUES (${body.source_id}::uuid,'running',now()) RETURNING id`;
    const runId = runs[0].id;
    let accepted = 0, rejected = 0;
    for (const item of body.items) {
      const title = typeof item.title === "string" ? item.title.trim().slice(0,500) : "";
      const price = Number(item.price);
      const currency = String(item.currency ?? "").toUpperCase();
      if (!title || !safeRetailerUrl(item.product_url, source.website_url) ||
          !Number.isFinite(price) || price < 0 || !/^[A-Z]{3}$/.test(currency)) { rejected += 1; continue; }
      const availability = ["in_stock","out_of_stock","preorder","backorder"].includes(item.availability ?? "") ? item.availability! : null;
      const gtin = GTIN(item.gtin) ? item.gtin : null;
      const imageUrl = typeof item.image_url === "string" && /^https:\/\//i.test(item.image_url) ? item.image_url.slice(0,2048) : null;
      const affiliateUrl = safeRetailerUrl(item.affiliate_url, source.website_url) ? item.affiliate_url : null;
      try {
        let productId: string | undefined;
        if (gtin) {
          const product = await sql`
            INSERT INTO products (canonical_name,brand,gtin,image_url,attributes)
            VALUES (${title},${item.brand ?? null},${gtin},${imageUrl},jsonb_build_object('source_type',${source.source_type}))
            ON CONFLICT (gtin) WHERE gtin IS NOT NULL DO UPDATE SET
              canonical_name=EXCLUDED.canonical_name, brand=COALESCE(EXCLUDED.brand,products.brand),
              image_url=COALESCE(EXCLUDED.image_url,products.image_url), updated_at=now()
            RETURNING id
          `;
          productId = product[0]?.id;
        } else {
          const existing = await sql`SELECT product_id FROM retailer_listings WHERE retailer_id=${source.retailer_id}::uuid AND market_id=${source.market_id}::uuid AND product_url=${item.product_url} LIMIT 1`;
          productId = existing[0]?.product_id;
          if (!productId) {
            const product = await sql`INSERT INTO products (canonical_name,brand,image_url,attributes) VALUES (${title},${item.brand ?? null},${imageUrl},jsonb_build_object('source_type',${source.source_type})) RETURNING id`;
            productId = product[0].id;
          }
        }
        const listing = await sql`
          INSERT INTO retailer_listings (retailer_id,market_id,product_id,retailer_sku,product_url,affiliate_url,title_at_source,availability_status,last_verified_at)
          VALUES (${source.retailer_id}::uuid,${source.market_id}::uuid,${productId}::uuid,${item.sku ?? null},
            ${item.product_url},${affiliateUrl},${title},${availability ?? "unknown"},CASE WHEN ${availability}::text IS NULL THEN NULL ELSE now() END)
          ON CONFLICT (retailer_id,market_id,product_url) DO UPDATE SET
            product_id=EXCLUDED.product_id, affiliate_url=COALESCE(EXCLUDED.affiliate_url,retailer_listings.affiliate_url),
            title_at_source=EXCLUDED.title_at_source,
            availability_status=CASE WHEN EXCLUDED.availability_status='unknown' THEN retailer_listings.availability_status ELSE EXCLUDED.availability_status END,
            last_verified_at=CASE WHEN EXCLUDED.availability_status='unknown' THEN retailer_listings.last_verified_at ELSE now() END,
            updated_at=now()
          RETURNING id
        `;
        if (gtin) await sql`
          INSERT INTO product_identifiers (product_id,identifier_type,normalized_value,source_id,evidence_url,verification_status)
          VALUES (${productId}::uuid,'gtin',${gtin},${body.source_id}::uuid,${item.product_url},'verified')
          ON CONFLICT (identifier_type,normalized_value,product_id) DO UPDATE SET
            source_id=EXCLUDED.source_id,evidence_url=EXCLUDED.evidence_url,verification_status='verified',updated_at=now()
        `;
        if (item.sku) await sql`
          INSERT INTO product_identifiers (product_id,identifier_type,normalized_value,source_id,evidence_url,verification_status)
          VALUES (${productId}::uuid,'retailer_sku',${String(item.sku).slice(0,120)},${body.source_id}::uuid,${item.product_url},'verified')
          ON CONFLICT (identifier_type,normalized_value,product_id) DO UPDATE SET
            source_id=EXCLUDED.source_id,evidence_url=EXCLUDED.evidence_url,verification_status='verified',updated_at=now()
        `;
        await sql`
          INSERT INTO price_observations (listing_id,price,currency_code,observed_at,source_id,evidence_url,verification_status,raw_evidence)
          VALUES (${listing[0].id}::uuid,${price},${currency},now(),${body.source_id}::uuid,${item.product_url},'verified',
            jsonb_build_object('feed_adapter','merchant-csv-v1','sku',${item.sku ?? null}))
        `;
        accepted += 1;
      } catch { rejected += 1; }
    }
    const status = rejected === 0 ? "succeeded" : accepted > 0 ? "partial" : "failed";
    await sql`UPDATE ingestion_runs SET status=${status},finished_at=now(),records_seen=${body.items.length},
      records_accepted=${accepted},records_rejected=${rejected} WHERE id=${runId}::uuid`;
    return Response.json({ run_id: runId, seen: body.items.length, accepted, rejected }, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch { return Response.json({ error: "Unable to import merchant feed." }, { status: 500 }); }
};

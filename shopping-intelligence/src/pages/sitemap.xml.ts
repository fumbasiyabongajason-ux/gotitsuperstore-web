import type { APIRoute } from "astro";
import { getDatabase } from "../lib/db";

export const prerender = false;

const SITE_URL = "https://gotitsuperstore.co.za";
const BASE_PATH = "/intelligence";
const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");

export const GET: APIRoute = async ({ locals }) => {
  const fixedPaths = ["/", "/about/", "/services/", "/contact/", "/insights/", "/affiliate-disclosure/", "/privacy/", "/terms/"];
  const entries = fixedPaths.map((path) => `<url><loc>${xml(new URL(`${BASE_PATH}${path}`, SITE_URL).toString())}</loc></url>`);
  try {
    const sql = getDatabase(locals);
    const products = await sql`
      SELECT DISTINCT m.country_code, p.id
      FROM products p
      JOIN retailer_listings l ON l.product_id = p.id AND l.is_active = true
      JOIN markets m ON m.id = l.market_id AND m.is_active = true
      JOIN price_observations po ON po.listing_id = l.id
      WHERE po.verification_status = 'verified'
        AND po.observed_at >= now() - interval '7 days'
    `;
    for (const product of products) {
      const loc = new URL(`${BASE_PATH}/${String(product.country_code).toLowerCase()}/products/${product.id}/`, SITE_URL).toString();
      entries.push(`<url><loc>${xml(loc)}</loc></url>`);
    }
    const articles = await sql`
      SELECT a.slug, a.updated_at
      FROM editorial_articles a
      WHERE a.status = 'published'
        AND a.fact_check_status = 'passed'
        AND (a.expires_at IS NULL OR a.expires_at > now())
        AND EXISTS (
          SELECT 1 FROM editorial_sources s
          WHERE s.article_id = a.id
            AND s.use_permission IN ('link_only','metadata_only','licensed','owned','manual_approved')
            AND s.attribution_text <> ''
        )
        AND NOT EXISTS (
          SELECT 1 FROM editorial_claims c
          WHERE c.article_id = a.id AND c.verification_status <> 'verified'
        )
      ORDER BY a.published_at DESC
    `;
    for (const article of articles) {
      const loc = new URL(`${BASE_PATH}/insights/${article.slug}/`, SITE_URL).toString();
      const lastmod = article.updated_at ? new Date(article.updated_at).toISOString() : null;
      entries.push(`<url><loc>${xml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`);
    }
  } catch {
    // Fail closed: retain only stable public pages when the database is unavailable.
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=900" } });
};

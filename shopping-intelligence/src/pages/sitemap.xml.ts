import type { APIRoute } from "astro";
import { getDatabase } from "../lib/db";

export const prerender = false;

function xml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export const GET: APIRoute = async ({ url }) => {
  try {
    const sql = getDatabase(Astro.locals);
    const [markets, products, articles] = await Promise.all([
      sql`SELECT country_code FROM markets WHERE is_active = true ORDER BY country_code ASC`,
      sql`
        SELECT DISTINCT m.country_code, p.id, GREATEST(p.updated_at, verified.observed_at) AS lastmod
        FROM products p
        JOIN retailer_listings l ON l.product_id = p.id AND l.is_active = true
        JOIN markets m ON m.id = l.market_id AND m.is_active = true
        JOIN LATERAL (
          SELECT po.observed_at
          FROM price_observations po
          WHERE po.listing_id = l.id
            AND po.verification_status = 'verified'
            AND po.observed_at >= now() - interval '7 days'
          ORDER BY po.observed_at DESC
          LIMIT 1
        ) verified ON true
        ORDER BY m.country_code ASC, p.id ASC
        LIMIT 50000
      `,
      sql`SELECT slug, updated_at AS lastmod FROM editorial_articles WHERE status = 'published' AND fact_check_status = 'passed' AND (expires_at IS NULL OR expires_at > now()) ORDER BY published_at DESC LIMIT 10000`
    ]);
    const origin = url.origin;
    const entries = [
      ...["/", "/about", "/services", "/contact", "/insights", "/affiliate-disclosure", "/privacy", "/terms"].map((path) => `<url><loc>${xml(new URL(path, origin).toString())}</loc></url>`),
      ...markets.map((market) => `<url><loc>${xml(new URL(`/${String(market.country_code).toLowerCase()}/`, origin).toString())}</loc></url>`),
      ...articles.map((article) => {
        const loc = new URL(`/insights/${article.slug}`, origin).toString();
        const lastmod = article.lastmod ? new Date(article.lastmod).toISOString() : null;
        return `<url><loc>${xml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
      }),
      ...products.map((product) => {
        const loc = new URL(`/${String(product.country_code).toLowerCase()}/products/${product.id}`, origin).toString();
        const lastmod = product.lastmod ? new Date(product.lastmod).toISOString() : null;
        return `<url><loc>${xml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
      })
    ];
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
    return new Response(body, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=900"
      }
    });
  } catch {
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
    });
  }
};

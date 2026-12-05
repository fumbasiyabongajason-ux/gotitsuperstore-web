import type { APIRoute } from "astro";
import { getDatabase } from "../../../lib/db";

export const GET: APIRoute = async ({ url }) => {
  const query = (url.searchParams.get("q") ?? "").trim();
  const limitValue = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(limitValue) ? Math.min(50, Math.max(1, Math.floor(limitValue))) : 20;

  if (query.length < 2 || query.length > 120) {
    return Response.json(
      { error: "Search query must contain between 2 and 120 characters." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT p.id, p.canonical_name, p.brand, p.model_number, p.gtin,
             p.description, p.image_url, c.slug AS category_slug, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.canonical_name ILIKE ${"%" + query + "%"}
         OR COALESCE(p.brand, '') ILIKE ${"%" + query + "%"}
         OR COALESCE(p.model_number, '') ILIKE ${"%" + query + "%"}
         OR COALESCE(p.gtin, '') = ${query}
      ORDER BY
        CASE WHEN lower(p.canonical_name) = lower(${query}) THEN 0 ELSE 1 END,
        p.canonical_name ASC
      LIMIT ${limit}
    `;
    return Response.json(
      { query, data: rows, count: rows.length },
      { headers: { "Cache-Control": "public, max-age=15, s-maxage=60" } }
    );
  } catch {
    return Response.json(
      { error: "Product search is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

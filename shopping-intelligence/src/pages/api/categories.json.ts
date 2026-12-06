import type { APIRoute } from "astro";
import { getDatabase } from "../../lib/db";

export const GET: APIRoute = async () => {
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT c.id, c.slug, c.name, c.description,
             COUNT(DISTINCT p.id)::int AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id, c.slug, c.name, c.description
      ORDER BY c.name ASC
    `;
    return Response.json(
      { data: rows, count: rows.length },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
    );
  } catch {
    return Response.json(
      { error: "Category directory is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

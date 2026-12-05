import type { APIRoute } from "astro";
import { getDatabase } from "../../lib/db";

export const GET: APIRoute = async () => {
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT id, slug, name, website_url, home_country_code, retailer_type
      FROM retailers
      WHERE is_active = true
      ORDER BY name ASC
    `;
    return Response.json(
      { data: rows, count: rows.length },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
    );
  } catch {
    return Response.json(
      { error: "Retailer directory is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

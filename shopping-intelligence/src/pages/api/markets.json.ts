import type { APIRoute } from "astro";
import { getDatabase } from "../../lib/db";

export const GET: APIRoute = async () => {
  try {
    const sql = getDatabase(Astro.locals);
    const rows = await sql`
      SELECT country_code, country_name, locale, currency_code, timezone
      FROM markets
      WHERE is_active = true
      ORDER BY country_name ASC
    `;
    return Response.json(
      { data: rows, count: rows.length },
      { headers: { "Cache-Control": "public, max-age=300, s-maxage=900" } }
    );
  } catch {
    return Response.json(
      { error: "Market directory is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

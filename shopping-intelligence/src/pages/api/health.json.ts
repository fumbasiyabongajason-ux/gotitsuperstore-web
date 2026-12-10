import type { APIRoute } from "astro";
import { getDatabase } from "../../lib/db";

export const GET: APIRoute = async () => {
  try {
    const sql = getDatabase(Astro.locals);
    const result = await sql`SELECT 1::int AS ok, now() AS database_time`;
    return Response.json(
      { status: "ok", database: "connected", checkedAt: result[0]?.database_time },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { status: "error", database: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

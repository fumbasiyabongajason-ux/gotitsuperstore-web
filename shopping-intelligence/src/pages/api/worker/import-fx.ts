import type { APIRoute } from "astro";
import { neon } from "@neondatabase/serverless";
import { getWorkerEnvironment, isAuthorizedWorker } from "../../../lib/worker-auth";
export const prerender = false;
const CURRENCY = /^[A-Z]{3}$/;
export const POST: APIRoute = async ({ request, locals }) => {
  let env: ReturnType<typeof getWorkerEnvironment>;
  try { env = getWorkerEnvironment(locals); }
  catch { return Response.json({ error: "Worker service is not configured." }, { status: 503 }); }
  if (!(await isAuthorizedWorker(request, env.secret))) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: { source_id?: string; base?: string; date?: string; rates?: Record<string, unknown> };
  try { body = await request.json(); }
  catch { return Response.json({ error: "A JSON request body is required." }, { status: 400 }); }
  const base = String(body.base ?? "").toUpperCase();
  if (!body.source_id || !CURRENCY.test(base) || !/^\d{4}-\d{2}-\d{2}$/.test(body.date ?? "") ||
      !body.rates || typeof body.rates !== "object" || Array.isArray(body.rates) || Object.keys(body.rates).length > 200) {
    return Response.json({ error: "A source, valid base currency, date and rates map are required." }, { status: 400 });
  }
  const observedAt = new Date(`${body.date}T16:00:00.000Z`);
  if (!Number.isFinite(observedAt.getTime()) || observedAt.toISOString().slice(0, 10) !== body.date || observedAt.getTime() > Date.now() + 86400000) {
    return Response.json({ error: "The FX observation date is invalid." }, { status: 400 });
  }
  const sql = neon(env.databaseUrl);
  try {
    const sources = await sql`
      SELECT id FROM data_sources
      WHERE id = ${body.source_id}::uuid AND source_type = 'official_api'
        AND permitted = true AND enabled = true
        AND source_url = 'https://api.frankfurter.dev/v1/latest' LIMIT 1
    `;
    if (!sources[0]) return Response.json({ error: "The FX source is not approved and enabled." }, { status: 403 });
    let accepted = 0, duplicates = 0, rejected = 0;
    for (const [rawCurrency, rawRate] of Object.entries(body.rates)) {
      const quote = rawCurrency.toUpperCase(), rate = Number(rawRate);
      if (!CURRENCY.test(quote) || quote === base || !Number.isFinite(rate) || rate <= 0 || rate > 1000000) {
        rejected += 1; continue;
      }
      const inserted = await sql`
        INSERT INTO exchange_rates (base_currency, quote_currency, rate, source_id, observed_at, verification_status, evidence_url)
        SELECT ${base}, ${quote}, ${rate}, ${body.source_id}::uuid, ${observedAt.toISOString()}::timestamptz, 'verified',
          ${`https://api.frankfurter.dev/v1/${body.date}?from=${base}`}
        WHERE NOT EXISTS (
          SELECT 1 FROM exchange_rates WHERE base_currency = ${base} AND quote_currency = ${quote}
            AND observed_at::date = ${body.date}::date AND verification_status = 'verified'
        ) RETURNING id
      `;
      if (inserted.length) accepted += 1; else duplicates += 1;
    }
    return Response.json({ accepted, duplicates, rejected, base, date: body.date }, {
      headers: { "content-type": "application/json", "cache-control": "no-store" }
    });
  } catch {
    return Response.json({ error: "Unable to import exchange rates." }, { status: 500 });
  }
};

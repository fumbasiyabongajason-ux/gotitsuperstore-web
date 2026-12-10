const API = "https://api.frankfurter.dev/v1/latest";
const CURRENCIES = new Set(["USD","EUR","GBP","ZAR","CAD","AUD","NZD","CHF","JPY","CNY","INR","BRL","MXN","SGD","HKD","SEK","NOK","DKK","PLN","CZK","HUF","RON","TRY","KRW","THB","IDR","MYR","PHP","ILS","AED"]);

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export async function runFrankfurterJob(job, { apiRequest }) {
  const sourceId = required("FX_SOURCE_ID");
  if (job.source_id !== sourceId) throw new Error("The job source does not match the configured FX source.");
  const base = String(job.payload?.base ?? "EUR").toUpperCase();
  if (!CURRENCIES.has(base)) throw new Error("Unsupported base currency.");
  const url = new URL(API);
  url.searchParams.set("from", base);
  const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.base !== base || !data.date || !data.rates || typeof data.rates !== "object") {
    throw new Error(`Frankfurter FX API returned HTTP ${response.status} or an invalid payload.`);
  }
  const rates = Object.fromEntries(Object.entries(data.rates).filter(([currency, rate]) =>
    CURRENCIES.has(currency) && Number.isFinite(Number(rate)) && Number(rate) > 0
  ));
  const imported = await apiRequest("/api/worker/import-fx", {
    source_id: job.source_id, base, date: data.date, rates
  });
  return { base, date: data.date, rate_count: Object.keys(rates).length, imported };
}

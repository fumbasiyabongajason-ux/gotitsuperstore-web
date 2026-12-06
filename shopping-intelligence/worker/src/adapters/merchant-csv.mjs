function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field); field = "";
      if (row.some(value => value.trim() !== "")) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error("Merchant CSV contains an unterminated quoted field.");
  if (field.length || row.length) { row.push(field); if (row.some(value => value.trim() !== "")) rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows.shift().map(value => value.replace(/^\uFEFF/, "").trim().toLowerCase());
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])));
}
function requiredConfig(job) {
  const config = job.source_configuration ?? {};
  if (config.adapter !== "merchant-csv-v1") throw new Error("The approved source is not configured for the merchant CSV adapter.");
  if (!["merchant_feed","affiliate_feed"].includes(job.source_type)) throw new Error("Merchant CSV adapter only accepts merchant or affiliate feed sources.");
  if (!job.source_url || !job.retailer_website) throw new Error("Merchant feed URL and retailer website are required.");
  const feedUrl = new URL(job.source_url);
  const retailerUrl = new URL(job.retailer_website);
  if (feedUrl.protocol !== "https:" || feedUrl.hostname === "localhost" || feedUrl.hostname.endsWith(".local") ||
      feedUrl.hostname !== (config.allowed_host ?? feedUrl.hostname)) {
    throw new Error("Merchant feed must use its explicitly approved HTTPS host.");
  }
  return { config, feedUrl, retailerUrl };
}
export async function runMerchantCsvJob(job, { apiRequest }) {
  const { config, feedUrl, retailerUrl } = requiredConfig(job);
  const headers = { accept: "text/csv, application/csv;q=0.9, */*;q=0.1" };
  if (config.auth_required === true) {
    const token = process.env.MERCHANT_FEED_TOKEN;
    if (!token) throw new Error("MERCHANT_FEED_TOKEN is required for this approved feed.");
    headers.authorization = `Bearer ${token}`;
  }
  const response = await fetch(feedUrl, { headers, redirect: "manual", signal: AbortSignal.timeout(30000) });
  if (!response.ok || response.status >= 300) throw new Error(`Merchant feed returned HTTP ${response.status}; redirects are not followed.`);
  const declaredSize = Number(response.headers.get("content-length") ?? 0);
  if (declaredSize > 10 * 1024 * 1024) throw new Error("Merchant feed exceeds the 10 MB limit.");
  const csv = await response.text();
  if (Buffer.byteLength(csv, "utf8") > 10 * 1024 * 1024) throw new Error("Merchant feed exceeds the 10 MB limit.");
  const raw = parseCSV(csv);
  if (raw.length > 2000) throw new Error("Merchant feed exceeds the 2,000-row per-job limit.");
  const map = config.field_map ?? {};
  const value = (record, key) => record[String(map[key] ?? key).toLowerCase()] ?? "";
  const items = raw.map(record => ({
    sku: value(record, "sku"),
    title: value(record, "title"),
    product_url: value(record, "product_url"),
    price: value(record, "price"),
    currency: value(record, "currency").toUpperCase(),
    gtin: value(record, "gtin"),
    brand: value(record, "brand"),
    image_url: value(record, "image_url"),
    availability: value(record, "availability").toLowerCase(),
    affiliate_url: value(record, "affiliate_url"),
    retailer_host: retailerUrl.hostname
  }));
  const imported = await apiRequest("/api/worker/import-merchant-feed", { source_id: job.source_id, items });
  return { records_seen: items.length, records_accepted: imported.accepted ?? 0, records_rejected: imported.rejected ?? 0, import_run_id: imported.run_id ?? null };
}

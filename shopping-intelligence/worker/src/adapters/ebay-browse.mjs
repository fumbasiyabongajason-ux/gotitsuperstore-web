const API_BASE = "https://api.ebay.com";
let cachedToken = null;
let tokenExpiresAt = 0;

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;
  const id = required("EBAY_CLIENT_ID");
  const secret = required("EBAY_CLIENT_SECRET");
  const credentials = Buffer.from(`${id}:${secret}`).toString("base64");
  const response = await fetch(`${API_BASE}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${credentials}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope"
    }),
    signal: AbortSignal.timeout(15000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error(`eBay OAuth failed with HTTP ${response.status}`);
  }
  cachedToken = payload.access_token;
  tokenExpiresAt = Date.now() + Math.max(60, Number(payload.expires_in) || 7200) * 1000;
  return cachedToken;
}

export function normalizeEbayItems(items) {
  return (items ?? []).map(item => ({
    item_id: item.itemId,
    title: item.title,
    product_url: item.itemWebUrl,
    affiliate_url: item.itemAffiliateWebUrl ?? null,
    price: item.price?.value,
    currency: item.price?.currency,
    gtin: Array.isArray(item.gtins) ? item.gtins[0] : item.gtin ?? null,
    image_url: item.image?.imageUrl ?? null,
    brand: item.localizedAspects?.find(aspect => aspect.name?.toLowerCase() === "brand")?.value ?? null,
    condition: item.condition ?? null,
    seller: item.seller?.username ?? null,
    buying_options: item.buyingOptions ?? []
  }));
}

export async function runEbayBrowseJob(job, { apiRequest }) {
  const expectedSourceId = required("EBAY_SOURCE_ID");
  if (job.source_id !== expectedSourceId) {
    throw new Error("The job source does not match the configured eBay source.");
  }
  const query = String(job.payload?.query ?? "").trim();
  if (query.length < 2 || query.length > 120) {
    throw new Error("An eBay search query between 2 and 120 characters is required.");
  }
  const marketplace = process.env.EBAY_MARKETPLACE_ID || "EBAY_US";
  if (!/^EBAY_[A-Z]{2}$/.test(marketplace)) throw new Error("Invalid eBay marketplace identifier.");
  const limit = Math.min(50, Math.max(1, Number.parseInt(job.payload?.limit, 10) || 25));
  const token = await getAccessToken();
  const url = new URL("/buy/browse/v1/item_summary/search", API_BASE);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  const headers = {
    authorization: `Bearer ${token}`,
    "X-EBAY-C-MARKETPLACE-ID": marketplace,
    accept: "application/json"
  };
  const campaignId = process.env.EBAY_AFFILIATE_CAMPAIGN_ID;
  if (campaignId) {
    if (!/^\\d{10}$/.test(campaignId)) throw new Error("EBAY_AFFILIATE_CAMPAIGN_ID must be a 10-digit eBay Partner Network campaign ID.");
    const context = [`affiliateCampaignId=${campaignId}`];
    const referenceId = process.env.EBAY_AFFILIATE_REFERENCE_ID;
    if (referenceId) context.push(`affiliateReferenceId=${referenceId.slice(0, 256)}`);
    headers["X-EBAY-C-ENDUSERCTX"] = context.join(",");
  }
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(20000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.errors?.[0]?.message;
    throw new Error(`eBay Browse API returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }

  const items = normalizeEbayItems(payload.itemSummaries ?? []);

  const imported = await apiRequest("/api/worker/import-ebay", {
    source_id: job.source_id,
    marketplace_id: marketplace,
    items
  });
  return {
    query,
    marketplace_id: marketplace,
    records_seen: items.length,
    records_accepted: imported.accepted ?? 0,
    records_rejected: imported.rejected ?? 0,
    import_run_id: imported.run_id ?? null
  };
}

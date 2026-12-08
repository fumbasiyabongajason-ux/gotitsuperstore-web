function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
function extractOpenAI(payload) {
  if (typeof payload.output_text === "string") return payload.output_text;
  return (payload.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text).join("\n");
}
function extractGemini(payload) {
  return (payload.candidates?.[0]?.content?.parts ?? []).map(part => part.text ?? "").join("\n");
}
async function generate(provider, key, model, prompt) {
  if (provider === "openai") {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, input: prompt }), signal: AbortSignal.timeout(60000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`OpenAI editorial generation failed: HTTP ${response.status}`);
    return extractOpenAI(payload);
  }
  if (provider === "gemini") {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(60000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(`Gemini editorial generation failed: HTTP ${response.status}`);
    return extractGemini(payload);
  }
  throw new Error("AI_PROVIDER must be openai or gemini.");
}

export async function runEditorialJob(job, { apiRequest }) {
  const provider = required("AI_PROVIDER").toLowerCase();
  const key = required("AI_API_KEY");
  const model = required("AI_MODEL");
  const productId = String(job.payload?.product_id ?? "");
  const marketCode = String(job.payload?.market_code ?? "ZA").toUpperCase();
  const contentType = String(job.payload?.content_type ?? "buying_guide");
  const slug = String(job.payload?.slug ?? "");
  if (!productId || !/^[A-Z]{2}$/.test(marketCode) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error("Editorial job requires product_id, market_code and a safe slug.");
  }
  const context = await apiRequest("/api/worker/editorial-context", {
    source_id: job.source_id, product_id: productId, market_code: marketCode
  });
  const product = context.product;
  const verifiedOffers = (context.offers ?? []).filter(offer => offer.price_verified);
  const facts = {
    product: { name: product.canonical_name, brand: product.brand, model: product.model_number, description: product.description },
    market: { name: product.market_name, currency: product.currency_code, locale: product.locale },
    verified_offers: verifiedOffers.map(offer => ({
      retailer: offer.retailer, price: offer.price, currency: offer.currency_code,
      observed_at: offer.price_observed_at, evidence_url: offer.evidence_url,
      availability: offer.stock_verified ? offer.availability_status : "unknown_or_stale"
    })),
    unverified_offer_count: (context.offers ?? []).length - verifiedOffers.length
  };
  const prompt = [
    "Write a useful, neutral shopping research draft in Markdown for this product and market.",
    "Use only the supplied facts. Do not invent product specifications, prices, stock, shipping, duties, taxes, delivery promises, returns or warranties.",
    "If evidence is missing, say that it has not been verified. Price observations must be described with their observation dates and retailer source.",
    "Do not imply that the cheapest offer is the best choice unless the supplied evidence supports it. Avoid fake urgency, fake discounts and unsupported superlatives.",
    "Output only the article body, with a clear heading and concise sections. This is an unpublished editorial draft that requires human fact-checking.",
    JSON.stringify(facts)
  ].join("\n\n");
  const markdown = (await generate(provider, key, model, prompt)).trim();
  if (markdown.length < 80 || markdown.length > 30000) throw new Error("AI provider returned an empty or oversized editorial draft.");
  const title = String(job.payload?.title ?? `${product.canonical_name}: shopping guide`).slice(0, 180);
  const summary = markdown.split(/\\n\\s*\\n/).map(part => part.replace(/^#{1,6}\\s+/gm, "").trim()).find(Boolean)?.slice(0, 320) || title;
  const saved = await apiRequest("/api/worker/save-editorial", {
    source_id: job.source_id, market_code: marketCode, content_type: contentType, slug, title, summary,
    body_markdown: markdown, locale: product.locale, model_provider: provider, model_name: model,
    source_listing_ids: context.listing_ids ?? []
  });
  return { editorial_id: saved.article?.id, slug: saved.article?.slug, title: saved.article?.title, publication_status: "draft", fact_check_status: "needs_review", evidence_offer_count: verifiedOffers.length };
}

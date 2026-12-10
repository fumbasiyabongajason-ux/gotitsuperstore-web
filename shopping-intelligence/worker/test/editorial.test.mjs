import test from "node:test";
import assert from "node:assert/strict";
import { runEditorialJob } from "../src/adapters/editorial.mjs";

test("editorial adapter rejects unsafe or incomplete jobs before calling APIs", async () => {
  process.env.AI_PROVIDER = "openai"; process.env.AI_API_KEY = "test"; process.env.AI_MODEL = "test";
  await assert.rejects(runEditorialJob({ source_id: "x", payload: {} }, { apiRequest: async () => { throw new Error("must not call"); } }), /requires product_id/);
});
test("editorial adapter saves AI text as an unpublished fact-check draft", async () => {
  process.env.AI_PROVIDER = "openai"; process.env.AI_API_KEY = "test"; process.env.AI_MODEL = "test";
  const originalFetch = globalThis.fetch;
  let saved;
  globalThis.fetch = async () => new Response(JSON.stringify({ output_text: "# Guide\n\n".padEnd(100, "Verified source evidence. ") }), { status: 200 });
  try {
    const result = await runEditorialJob({ source_id: "approved", payload: { product_id: "product-id", market_code: "ZA", slug: "sample-guide" } }, {
      apiRequest: async (path, body) => {
        if (path.endsWith("editorial-context")) return {
          product: { canonical_name: "Sample product", market_name: "South Africa", currency_code: "ZAR", locale: "en-ZA" },
          offers: [{ listing_id: "listing-id", retailer: "Retailer", price: 100, currency_code: "ZAR", price_verified: true, evidence_url: "https://retailer.example/product" }],
          listing_ids: ["listing-id"]
        };
        saved = { path, body };
        return { draft: { id: "draft-id", title: body.title }, article: { id: "article-id", slug: "za-sample-guide", title: body.title } };
      }
    });
    assert.equal(saved.path, "/api/worker/save-editorial");
    assert.equal(saved.body.publication_status, undefined);
    assert.ok(saved.body.summary.length > 0);
    assert.equal(result.editorial_id, "article-id");
    assert.equal(result.slug, "za-sample-guide");
    assert.equal(result.publication_status, "draft");
    assert.equal(result.fact_check_status, "needs_review");
  } finally { globalThis.fetch = originalFetch; }
});

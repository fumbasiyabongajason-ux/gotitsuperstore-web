import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEbayItems, runEbayBrowseJob } from "../src/adapters/ebay-browse.mjs";

process.env.EBAY_CLIENT_ID = "test-client";
process.env.EBAY_CLIENT_SECRET = "test-secret";
process.env.EBAY_SOURCE_ID = "source-ebay-us";
process.env.EBAY_MARKETPLACE_ID = "EBAY_US";
process.env.EBAY_AFFILIATE_CAMPAIGN_ID = "1234567890";
process.env.EBAY_AFFILIATE_REFERENCE_ID = "shopping-test";

test("normalizes eBay item summaries without inventing missing fields", () => {
  const [item] = normalizeEbayItems([{
    itemId: "v1|123|0",
    title: "Example headphones",
    itemWebUrl: "https://www.ebay.com/itm/123",
    price: { value: "79.99", currency: "USD" },
    gtins: ["0123456789012"],
    image: { imageUrl: "https://i.ebayimg.com/image.jpg" },
    localizedAspects: [{ name: "Brand", value: "Example" }],
    condition: "New",
    seller: { username: "seller-one" },
    buyingOptions: ["FIXED_PRICE"]
  }]);
  assert.equal(item.item_id, "v1|123|0");
  assert.equal(item.price, "79.99");
  assert.equal(item.currency, "USD");
  assert.equal(item.gtin, "0123456789012");
  assert.equal(item.brand, "Example");
  assert.deepEqual(item.buying_options, ["FIXED_PRICE"]);
  assert.equal(item.affiliate_url, null);
});

test("rejects jobs for a different source before making network calls", async () => {
  await assert.rejects(
    runEbayBrowseJob({ source_id: "other-source", payload: { query: "headphones" } }, { apiRequest: async () => ({}) }),
    /does not match the configured eBay source/
  );
});

test("uses OAuth, searches the selected marketplace and submits normalized evidence", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.includes("/identity/v1/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "temporary-test-token", expires_in: 3600 }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    return new Response(JSON.stringify({
      itemSummaries: [{
        itemId: "v1|456|0",
        title: "Test keyboard",
        itemWebUrl: "https://www.ebay.com/itm/456",
        price: { value: "49.50", currency: "USD" }
      }]
    }), { status: 200, headers: { "content-type": "application/json" } });
  };

  try {
    let imported;
    const result = await runEbayBrowseJob(
      { source_id: "source-ebay-us", payload: { query: "mechanical keyboard", limit: 10 } },
      { apiRequest: async (path, body) => {
        imported = { path, body };
        return { accepted: 1, rejected: 0, run_id: "run-123" };
      } }
    );
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /identity\/v1\/oauth2\/token/);
    assert.match(requests[1].url, /q=mechanical\+keyboard/);
    assert.equal(requests[1].init.headers["X-EBAY-C-MARKETPLACE-ID"], "EBAY_US");
    assert.equal(requests[1].init.headers["X-EBAY-C-ENDUSERCTX"], "affiliateCampaignId=1234567890,affiliateReferenceId=shopping-test");
    assert.equal(imported.path, "/api/worker/import-ebay");
    assert.equal(imported.body.items[0].price, "49.50");
    assert.equal(result.records_accepted, 1);
    assert.equal(result.import_run_id, "run-123");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

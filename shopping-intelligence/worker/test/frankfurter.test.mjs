import test from "node:test";
import assert from "node:assert/strict";
import { runFrankfurterJob } from "../src/adapters/frankfurter.mjs";

test("Frankfurter adapter refuses a mismatched source before network access", async () => {
  process.env.FX_SOURCE_ID = "approved-fx-source";
  await assert.rejects(runFrankfurterJob({ source_id: "other-source", payload: {} }, { apiRequest: async () => ({}) }), /does not match/);
});
test("Frankfurter adapter rejects unsupported currency codes", async () => {
  process.env.FX_SOURCE_ID = "approved-fx-source";
  await assert.rejects(runFrankfurterJob({ source_id: "approved-fx-source", payload: { base: "XXX" } }, { apiRequest: async () => ({}) }), /Unsupported base currency/);
});
test("Frankfurter adapter normalizes valid reference rates and imports evidence", async () => {
  process.env.FX_SOURCE_ID = "approved-fx-source";
  const originalFetch = globalThis.fetch;
  let imported;
  globalThis.fetch = async () => new Response(JSON.stringify({ amount: 1, base: "EUR", date: "2026-12-04", rates: { USD: 1.17, ZAR: 19.2, XXX: -1 } }), { status: 200 });
  try {
    const result = await runFrankfurterJob({ source_id: "approved-fx-source", payload: { base: "EUR" } }, {
      apiRequest: async (path, body) => { imported = { path, body }; return { accepted: 2 }; }
    });
    assert.equal(imported.path, "/api/worker/import-fx");
    assert.deepEqual(imported.body.rates, { USD: 1.17, ZAR: 19.2 });
    assert.equal(result.rate_count, 2);
  } finally { globalThis.fetch = originalFetch; }
});

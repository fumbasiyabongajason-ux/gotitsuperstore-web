import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIdentityText, scoreProductMatch } from "../src/lib/product-matching.mjs";
test("normalizes punctuation, accents and whitespace", () => assert.equal(normalizeIdentityText("  Café—Pro  500 "), "cafe pro 500"));
test("exact GTIN is a deterministic exact match", () => {
  const result = scoreProductMatch({ gtin: "0123456789012" }, { gtin: "0123456789012" });
  assert.equal(result.score, 1); assert.equal(result.decision, "exact");
});
test("conflicting GTINs are never merged", () => {
  const result = scoreProductMatch({ gtin: "0123456789012" }, { gtin: "1123456789012" });
  assert.equal(result.decision, "reject");
});
test("brand and model agreement produces a strong candidate", () => {
  const result = scoreProductMatch(
    { brand: "Acme", model_number: "X-100", title: "Acme X100 wireless headphones" },
    { brand: "ACME", model_number: "x 100", title: "Wireless headphones X100 by Acme" }
  );
  assert.ok(result.score >= 0.9); assert.equal(result.decision, "candidate");
});
test("brand conflicts prevent automatic matching", () => {
  const result = scoreProductMatch(
    { brand: "Acme", title: "Wireless headphones model 100" },
    { brand: "Other", title: "Wireless headphones model 100" }
  );
  assert.equal(result.decision, "reject");
});

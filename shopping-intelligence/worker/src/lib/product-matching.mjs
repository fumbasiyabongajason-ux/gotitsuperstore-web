const STOP_WORDS = new Set(["the","and","for","with","from","new","best","official","edition"]);
export function normalizeIdentityText(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function tokens(value) {
  return new Set(normalizeIdentityText(value).split(" ").filter(token => token.length > 1 && !STOP_WORDS.has(token)));
}
function jaccard(left, right) {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const item of left) if (right.has(item)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}
export function scoreProductMatch(left, right) {
  const a = left ?? {}, b = right ?? {};
  const gtinA = normalizeIdentityText(a.gtin), gtinB = normalizeIdentityText(b.gtin);
  if (gtinA && gtinB && gtinA === gtinB) return { score: 1, decision: "exact", reasons: ["exact_gtin"] };
  if (gtinA && gtinB && gtinA !== gtinB) return { score: 0, decision: "reject", reasons: ["conflicting_gtin"] };
  const brandA = normalizeIdentityText(a.brand), brandB = normalizeIdentityText(b.brand);
  const modelA = normalizeIdentityText(a.model_number ?? a.model), modelB = normalizeIdentityText(b.model_number ?? b.model);
  const nameScore = jaccard(tokens(a.title ?? a.canonical_name), tokens(b.title ?? b.canonical_name));
  const reasons = [];
  let score = nameScore * 0.45;
  if (brandA && brandB) {
    if (brandA !== brandB) return { score: Math.min(score, 0.2), decision: "reject", reasons: ["brand_conflict"] };
    score += 0.2; reasons.push("brand_match");
  }
  if (modelA && modelB) {
    if (modelA !== modelB) return { score: Math.min(score, 0.25), decision: "reject", reasons: ["model_conflict"] };
    score += 0.35; reasons.push("model_match");
  }
  if (nameScore >= 0.8) reasons.push("strong_title_similarity");
  score = Math.min(0.99, Number(score.toFixed(4)));
  return { score, decision: score >= 0.9 ? "candidate" : "review", reasons: [...reasons, "title_similarity"] };
}

const form = document.querySelector<HTMLFormElement>("#product-search");
const queryInput = document.querySelector<HTMLInputElement>("#product-query");
const marketInput = document.querySelector<HTMLInputElement>("#product-market");
const results = document.querySelector<HTMLElement>("#product-results");
const searchStatus = document.querySelector<HTMLElement>("#product-search-status");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = queryInput?.value.trim() ?? "";
  const market = (marketInput?.value.trim() ?? "ZA").toUpperCase();
  if (query.length < 2 || query.length > 120 || !/^[A-Z]{2}$/.test(market)) {
    if (searchStatus) searchStatus.textContent = "Enter at least two search characters and a two-letter market code.";
    return;
  }
  if (searchStatus) searchStatus.textContent = "Searching verified product records…";
  if (results) results.replaceChildren();
  try {
    const response = await fetch(`/api/products/search.json?q=${encodeURIComponent(query)}&limit=30`, {
      headers: { accept: "application/json" }
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error ?? "Search unavailable");
    if (!payload.data?.length) {
      if (searchStatus) searchStatus.textContent = "No matching products are in the catalogue yet. Product coverage grows as approved retailer feeds are connected.";
      return;
    }
    for (const product of payload.data) {
      const article = document.createElement("article");
      const title = document.createElement("h3");
      title.textContent = product.canonical_name;
      article.append(title);
      if (product.brand) {
        const brand = document.createElement("p");
        brand.textContent = `Brand: ${product.brand}`;
        article.append(brand);
      }
      const link = document.createElement("a");
      link.href = `/${market.toLowerCase()}/products/${encodeURIComponent(product.id)}`;
      link.textContent = "View product and retailer comparison";
      article.append(link);
      results?.append(article);
    }
    if (searchStatus) searchStatus.textContent = `${payload.count} catalogue result(s). Retailer prices are checked separately on each product page.`;
  } catch (error) {
    if (searchStatus) searchStatus.textContent = error instanceof Error ? error.message : "Search could not be completed.";
  }
});

import publishedArticles from "../data/published-articles.json";

type PublishedArticle = {
  slug: string;
  title: string;
  summary: string;
  body_text: string;
  seo_title?: string | null;
  seo_keywords?: string[] | string | null;
};

const form = document.querySelector<HTMLFormElement>("#product-search");
const queryInput = document.querySelector<HTMLInputElement>("#product-query");
const results = document.querySelector<HTMLElement>("#product-results");
const searchStatus = document.querySelector<HTMLElement>("#product-search-status");

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = queryInput?.value.trim().toLowerCase() ?? "";
  if (query.length < 2 || query.length > 120) {
    if (searchStatus) searchStatus.textContent = "Enter at least two search characters.";
    return;
  }
  if (results) results.replaceChildren();

  const words = query.split(/\\s+/).filter(Boolean);
  const ranked = (publishedArticles as PublishedArticle[])
    .map((article) => {
      const title = `${article.title} ${article.seo_title ?? ""}`.toLowerCase();
      const summary = String(article.summary ?? "").toLowerCase();
      const keywords = Array.isArray(article.seo_keywords)
        ? article.seo_keywords.join(" ").toLowerCase()
        : String(article.seo_keywords ?? "").toLowerCase();
      const body = String(article.body_text ?? "").toLowerCase();
      const score = words.reduce((total, word) => total
        + (title.includes(word) ? 5 : 0)
        + (keywords.includes(word) ? 4 : 0)
        + (summary.includes(word) ? 2 : 0)
        + (body.includes(word) ? 1 : 0), 0);
      return { article, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  if (!ranked.length) {
    if (searchStatus) searchStatus.textContent = "No matching guide found yet. Try a product name, retailer or a broader phrase.";
    return;
  }

  for (const { article } of ranked) {
    const card = document.createElement("article");
    const heading = document.createElement("h3");
    const link = document.createElement("a");
    link.href = `/insights/${encodeURIComponent(article.slug)}/`;
    link.textContent = article.title;
    heading.append(link);
    const summary = document.createElement("p");
    summary.textContent = article.summary;
    card.append(heading, summary);
    results?.append(card);
  }

  if (searchStatus) {
    searchStatus.textContent = `Found ${ranked.length} matching research page(s). Live price comparisons will be enabled when verified retailer offer feeds are connected.`;
  }
});

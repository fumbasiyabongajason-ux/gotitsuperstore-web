import type { APIRoute } from "astro";
import publishedArticles from "../data/published-articles.json";

export const prerender = true;

const SITE_URL = "https://gotit-shopping-intelligence.pages.dev";

function xml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export const GET: APIRoute = async () => {
  const fixedPaths = [
    "/", "/about/", "/services/", "/contact/", "/insights/",
    "/affiliate-disclosure/", "/privacy/", "/terms/"
  ];
  const entries = [
    ...fixedPaths.map((path) => `<url><loc>${xml(new URL(path, SITE_URL).toString())}</loc></url>`),
    ...publishedArticles.map((article: any) => {
      const loc = new URL(`/insights/${article.slug}/`, SITE_URL).toString();
      const lastmod = article.updated_at ? new Date(article.updated_at).toISOString() : null;
      return `<url><loc>${xml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
    })
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900"
    }
  });
};

import type { APIRoute } from "astro";

export const prerender = true;

const SITE_URL = "https://gotit-shopping-intelligence.pages.dev";

export const GET: APIRoute = async () => {
  const body = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /dashboard",
    "Disallow: /api/",
    "Disallow: /search",
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    ""
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600"
    }
  });
};

import type { APIRoute } from "astro";

export const prerender = false;

const SITE_URL = "https://gotitsuperstore.co.za/intelligence";

export const GET: APIRoute = async ({ url }) => {
  const isPreview = url.hostname !== "gotit-shopping-intelligence.fumbasiyabongajason.workers.dev";
  const body = [
    "User-agent: *",
    isPreview ? "Disallow: /" : "Allow: /intelligence/",
    ...(isPreview ? [] : ["Disallow: /dashboard", "Disallow: /api/", "Disallow: /intelligence/dashboard", "Disallow: /intelligence/api/", "Disallow: /intelligence/search", `Sitemap: ${SITE_URL}/sitemap.xml`]),
    ""
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" } });
};

import type { APIRoute } from "astro";

type RuntimeLocals = { runtime?: { env?: { CF_PAGES_BRANCH?: string } } };
export const prerender = false;

const SITE_URL = "https://gotitsuperstore.co.za/intelligence";
const PRODUCTION_HOSTS = new Set([
  "gotit-shopping-intelligence.fumbasiyabongajason.workers.dev",
  "gotitsuperstore.co.za"
]);

export const GET: APIRoute = async ({ locals, url }) => {
  const branch = (locals as RuntimeLocals).runtime?.env?.CF_PAGES_BRANCH;
  const isPreview = branch
    ? branch !== "main"
    : !PRODUCTION_HOSTS.has(url.hostname);
  const body = [
    "User-agent: *",
    isPreview ? "Disallow: /" : "Allow: /intelligence/",
    ...(isPreview ? [] : [
      "Disallow: /intelligence/dashboard",
      "Disallow: /intelligence/api/",
      "Disallow: /intelligence/search",
      `Sitemap: ${SITE_URL}/sitemap.xml`
    ]),
    ""
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300"
    }
  });
};

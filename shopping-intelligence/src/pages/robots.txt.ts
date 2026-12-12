import type { APIRoute } from "astro";

type PagesLocals = { runtime?: { env?: { CF_PAGES_BRANCH?: string } } };
export const prerender = false;

const SITE_URL = "https://gotitsuperstore.co.za/intelligence";

export const GET: APIRoute = async ({ locals }) => {
  const branch = (locals as PagesLocals).runtime?.env?.CF_PAGES_BRANCH;
  const isPreview = Boolean(branch && branch !== "main");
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

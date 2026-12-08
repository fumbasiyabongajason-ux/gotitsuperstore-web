import type { APIRoute } from "astro";

type PagesRuntimeLocals = {
  runtime?: {
    env?: {
      CF_PAGES_BRANCH?: string;
    };
  };
};

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  const branch = (locals as PagesRuntimeLocals).runtime?.env?.CF_PAGES_BRANCH;
  const isPreview = Boolean(branch && branch !== "main");
  const sitemap = new URL("/sitemap.xml", url.origin).toString();
  const body = isPreview
    ? ["User-agent: *", "Disallow: /", ""].join("\n")
    : [
        "User-agent: *",
        "Allow: /",
        "Disallow: /dashboard",
        "Disallow: /api/",
        "Disallow: /search",
        `Sitemap: ${sitemap}`,
        ""
      ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      ...(isPreview ? { "X-Robots-Tag": "noindex, nofollow" } : {})
    }
  });
};

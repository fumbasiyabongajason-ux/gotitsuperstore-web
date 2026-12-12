import { defineMiddleware } from "astro:middleware";

type PagesRuntimeLocals = {
  runtime?: {
    env?: {
      CF_PAGES_BRANCH?: string;
    };
  };
};

const BASE_PATH = "/intelligence";

export const onRequest = defineMiddleware(async (context, next) => {
  const pathname = new URL(context.request.url).pathname;

  // The Worker remains independently reachable, but its public app lives
  // beneath the mall's /intelligence path when proxied by Netlify.
  if (pathname === "/") {
    return Response.redirect(new URL(`${BASE_PATH}/`, context.request.url), 302);
  }

  const response = await next();
  const branch = (context.locals as PagesRuntimeLocals).runtime?.env?.CF_PAGES_BRANCH;
  if (branch && branch !== "main") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Content-Security-Policy", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; upgrade-insecure-requests");

  const location = response.headers.get("Location");
  if (location?.startsWith("/") && !location.startsWith(`${BASE_PATH}/`)) {
    const headers = new Headers(response.headers);
    headers.set("Location", `${BASE_PATH}${location}`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!/(text\/html|text\/javascript|application\/javascript|text\/css|application\/json|application\/xml|text\/xml)/i.test(contentType)) {
    return response;
  }

  let body = await response.text();
  // Convert the app's root-relative links, fetch URLs and asset paths into
  // paths under /intelligence without changing the visitor's mall hostname.
  body = body.replace(/(["'`])\/(?!\/|intelligence\/)(?=[A-Za-z0-9._~!$&()*+,;=:@%?#-]|["'`])/g, "$1/intelligence/");
  // Canonical tags must describe the public path, not the Worker hostname or
  // the mall root. Keep non-canonical links to the mall untouched.
  body = body.replace(/(<link\b(?=[^>]*\brel=["']canonical["'])(?=[^>]*\bhref=["'])[^>]*\bhref=["'])https:\/\/gotitsuperstore\.co\.za(\/(?!intelligence\/)[^"']*)?(["'])/gi, "$1https://gotitsuperstore.co.za/intelligence$2$3");

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.delete("etag");
  headers.delete("content-md5");
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
});

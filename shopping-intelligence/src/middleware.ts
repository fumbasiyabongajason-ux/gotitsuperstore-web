import { defineMiddleware } from "astro:middleware";

type PagesRuntimeLocals = {
  runtime?: {
    env?: {
      CF_PAGES_BRANCH?: string;
    };
  };
};

export const onRequest = defineMiddleware(async (context, next) => {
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
  return response;
});

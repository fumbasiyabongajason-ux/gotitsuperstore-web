import { defineMiddleware } from "astro:middleware";
import { hasAcceptedTerms, isAuthenticated } from "./lib/google-auth";

export const onRequest = defineMiddleware(async (context, next) => {
  const authenticated = await isAuthenticated(context.request, context.locals);
  const termsAccepted = await hasAcceptedTerms(context.request, context.locals);
  (context.locals as typeof context.locals & { isAuthenticated?: boolean; termsAccepted?: boolean }).isAuthenticated = authenticated;
  (context.locals as typeof context.locals & { isAuthenticated?: boolean; termsAccepted?: boolean }).termsAccepted = termsAccepted;
  const pathname = new URL(context.request.url).pathname;
  const segments = pathname.split("/");
  const marketProductPath = segments.length >= 4 && /^[a-z]{2}$/i.test(segments[1]) && segments[2] === "products";
  const protectedPath = pathname === "/insights" || pathname.startsWith("/insights/")
    || pathname === "/search" || marketProductPath;

  let response: Response;
  if (protectedPath && !authenticated) {
    response = Response.redirect(new URL("/?login=required", context.request.url), 302);
  } else if (protectedPath && !termsAccepted) {
    response = Response.redirect(new URL("/?terms=required", context.request.url), 302);
  } else {
    response = await next();
  }

  const branch = (context.locals as typeof context.locals & { runtime?: { env?: { CF_PAGES_BRANCH?: string } } }).runtime?.env?.CF_PAGES_BRANCH;
  if (branch && branch !== "main") response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cache-Control", protectedPath ? "private, no-store" : "public, max-age=0, must-revalidate");
  response.headers.set("Content-Security-Policy", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; upgrade-insecure-requests");
  return response;
});

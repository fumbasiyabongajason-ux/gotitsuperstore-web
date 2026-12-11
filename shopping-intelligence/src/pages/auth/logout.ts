import type { APIRoute } from "astro";
import { clearCookieHeader, AUTH_COOKIE_NAME, OAUTH_TRANSACTION_COOKIE_NAME, TERMS_COOKIE_NAME } from "../../lib/google-auth";

export const GET: APIRoute = async ({ request }) => {
  const headers = new Headers({ Location: new URL("/", request.url).toString(), "Cache-Control": "no-store" });
  headers.append("Set-Cookie", clearCookieHeader(AUTH_COOKIE_NAME));
  headers.append("Set-Cookie", clearCookieHeader(OAUTH_TRANSACTION_COOKIE_NAME));
  headers.append("Set-Cookie", clearCookieHeader(TERMS_COOKIE_NAME));
  return new Response(null, { status: 302, headers });
};

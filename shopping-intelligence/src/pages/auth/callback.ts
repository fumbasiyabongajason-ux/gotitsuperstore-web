import type { APIRoute } from "astro";
import {
  clearCookieHeader, cookieHeader, createSessionCookie, decodeTransaction, getCookie,
  getGoogleAuthEnvironment, OAUTH_TRANSACTION_COOKIE_NAME, verifiedCookiePayload,
  verifyGoogleIdToken, AUTH_COOKIE_NAME
} from "../../lib/google-auth";

const redirect = (url: URL, sessionCookie?: string) => {
  const headers = new Headers({ Location: url.toString(), "Cache-Control": "no-store" });
  headers.append("Set-Cookie", clearCookieHeader(OAUTH_TRANSACTION_COOKIE_NAME));
  if (sessionCookie) headers.append("Set-Cookie", sessionCookie);
  return new Response(null, { status: 302, headers });
};

export const GET: APIRoute = async ({ request, locals }) => {
  const config = getGoogleAuthEnvironment(locals);
  const origin = new URL(request.url);
  const home = new URL("/", origin);
  if (!config) return new Response("Google sign-in is not configured yet.", { status: 503 });
  const fail = () => {
    home.searchParams.set("login", "failed");
    return redirect(home);
  };
  const params = origin.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  if (params.has("error") || !code || !state) return fail();
  const signedTransaction = getCookie(request, OAUTH_TRANSACTION_COOKIE_NAME);
  const payload = await verifiedCookiePayload(signedTransaction, config.sessionSecret);
  if (!payload) return fail();
  const transaction = decodeTransaction(payload);
  if (!transaction || transaction.state !== state || Date.now() - transaction.createdAt > 10 * 60 * 1000 || Date.now() < transaction.createdAt - 60_000) return fail();
  const redirectUri = config.redirectUri || new URL("/auth/callback", origin).toString();
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: transaction.verifier
    })
  });
  if (!tokenResponse.ok) return fail();
  const tokenData = await tokenResponse.json() as { id_token?: string };
  if (!tokenData.id_token) return fail();
  try {
    await verifyGoogleIdToken(tokenData.id_token, config.clientId, transaction.nonce);
  } catch {
    return fail();
  }
  home.searchParams.set("login", "success");
  return redirect(home, await createSessionCookie(config.sessionSecret));
};

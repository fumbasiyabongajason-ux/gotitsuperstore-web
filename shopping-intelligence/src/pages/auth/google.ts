import type { APIRoute } from "astro";
import {
  cookieHeader, encodeTransaction, getGoogleAuthEnvironment, OAUTH_TRANSACTION_COOKIE_NAME,
  randomToken, signedCookieValue
} from "../../lib/google-auth";

const sha256 = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const base64Url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("=", "").replaceAll("+", "-").replaceAll("/", "_");
};

export const GET: APIRoute = async ({ request, locals }) => {
  const config = getGoogleAuthEnvironment(locals);
  if (!config) return new Response("Google sign-in is not configured yet. Please try again later.", { status: 503 });
  const redirectUri = config.redirectUri || new URL("/auth/callback", request.url).toString();
  const transaction = {
    state: randomToken(32),
    nonce: randomToken(32),
    verifier: randomToken(48),
    createdAt: Date.now()
  };
  const payload = encodeTransaction(transaction);
  const signed = await signedCookieValue(payload, config.sessionSecret);
  const challenge = base64Url(await sha256(transaction.verifier));
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid",
    state: transaction.state,
    nonce: transaction.nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account"
  }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: authorize.toString(),
      "Set-Cookie": cookieHeader(OAUTH_TRANSACTION_COOKIE_NAME, signed, 600),
      "Cache-Control": "no-store"
    }
  });
};

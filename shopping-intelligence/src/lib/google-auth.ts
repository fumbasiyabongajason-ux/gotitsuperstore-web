const encoder = new TextEncoder();
const SESSION_COOKIE = "gsi_auth";
const TRANSACTION_COOKIE = "gsi_oauth_tx";
const TERMS_COOKIE = "gsi_terms";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export type GoogleAuthEnvironment = {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  AUTH_SESSION_SECRET?: string;
};

function environment(locals: unknown): GoogleAuthEnvironment {
  return (locals as { runtime?: { env?: GoogleAuthEnvironment } }).runtime?.env ?? {};
}

export function getGoogleAuthEnvironment(locals: unknown) {
  const env = environment(locals);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.AUTH_SESSION_SECRET || env.AUTH_SESSION_SECRET.length < 32) return null;
  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    sessionSecret: env.AUTH_SESSION_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI
  };
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJson<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(fromBase64Url(value))) as T;
}

export function randomToken(bytes = 32) {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function signature(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

async function verifySignature(value: string, supplied: string, secret: string) {
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, fromBase64Url(supplied), encoder.encode(value));
  } catch {
    return false;
  }
}

export async function signedCookieValue(payload: string, secret: string) {
  return payload + "." + await signature(payload, secret);
}

export async function verifiedCookiePayload(value: string | null, secret: string) {
  if (!value) return null;
  const split = value.lastIndexOf(".");
  if (split <= 0) return null;
  const payload = value.slice(0, split);
  const supplied = value.slice(split + 1);
  return await verifySignature(payload, supplied, secret) ? payload : null;
}

export function getCookie(request: Request, name: string) {
  const cookies = request.headers.get("cookie") ?? "";
  for (const item of cookies.split(";")) {
    const index = item.indexOf("=");
    if (index < 0) continue;
    if (item.slice(0, index).trim() === name) return item.slice(index + 1).trim();
  }
  return null;
}

export function cookieHeader(name: string, value: string, maxAge: number) {
  return name + "=" + value + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
}

export function clearCookieHeader(name: string) {
  return name + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
}

export async function createSessionCookie(secret: string) {
  const issuedAt = String(Math.floor(Date.now() / 1000));
  const payload = issuedAt + "." + randomToken(24);
  return cookieHeader(SESSION_COOKIE, await signedCookieValue(payload, secret), SESSION_MAX_AGE_SECONDS);
}

export async function createTermsCookie(secret: string) {
  const payload = "v1.1." + String(Math.floor(Date.now() / 1000)) + "." + randomToken(16);
  return cookieHeader(TERMS_COOKIE, await signedCookieValue(payload, secret), SESSION_MAX_AGE_SECONDS);
}

export async function hasAcceptedTerms(request: Request, locals: unknown) {
  const env = environment(locals);
  if (!env.AUTH_SESSION_SECRET) return false;
  const payload = await verifiedCookiePayload(getCookie(request, TERMS_COOKIE), env.AUTH_SESSION_SECRET);
  if (!payload) return false;
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || parts[1] !== "1" || !Number.isFinite(Number(parts[2]))) return false;
  const acceptedAt = Number(parts[2]);
  const now = Math.floor(Date.now() / 1000);
  return acceptedAt <= now + 60 && now - acceptedAt <= SESSION_MAX_AGE_SECONDS;
}

export async function isAuthenticated(request: Request, locals: unknown) {
  const env = environment(locals);
  if (!env.AUTH_SESSION_SECRET) return false;
  const payload = await verifiedCookiePayload(getCookie(request, SESSION_COOKIE), env.AUTH_SESSION_SECRET);
  if (!payload) return false;
  const issuedAtPart = payload.split(".", 1)[0];
  if (!/^\d+$/.test(issuedAtPart)) return false;
  const issuedAt = Number(issuedAtPart);
  const now = Math.floor(Date.now() / 1000);
  return issuedAt <= now + 60 && now - issuedAt <= SESSION_MAX_AGE_SECONDS;
}

export function encodeTransaction(transaction: { state: string; nonce: string; verifier: string; createdAt: number }) {
  return base64Url(encoder.encode(JSON.stringify(transaction)));
}

export function decodeTransaction(value: string) {
  try {
    return decodeJson<{ state: string; nonce: string; verifier: string; createdAt: number }>(value);
  } catch {
    return null;
  }
}

export async function verifyGoogleIdToken(idToken: string, clientId: string, expectedNonce: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Google returned an invalid identity token.");
  const header = decodeJson<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeJson<{ iss?: string; aud?: string | string[]; exp?: number; iat?: number; nonce?: string; sub?: string }>(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Google identity token uses an unsupported signing key.");
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") throw new Error("Google identity token issuer did not match.");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(clientId)) throw new Error("Google identity token audience did not match this site.");
  const now = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp <= now || !claims.iat || claims.iat > now + 60) throw new Error("Google identity token has expired or is not yet valid.");
  if (claims.nonce !== expectedNonce || !claims.sub) throw new Error("Google identity token could not be matched to this sign-in.");
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("Google signing keys could not be retrieved.");
  const jwks = await response.json() as { keys?: JsonWebKey[] };
  const jwk = jwks.keys?.find((key) => (key as JsonWebKey & { kid?: string }).kid === header.kid);
  if (!jwk) throw new Error("Google signing key was not recognised.");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromBase64Url(parts[2]), encoder.encode(parts[0] + "." + parts[1]));
  if (!valid) throw new Error("Google identity token signature is invalid.");
  return true;
}

export const AUTH_COOKIE_NAME = SESSION_COOKIE;
export const OAUTH_TRANSACTION_COOKIE_NAME = TRANSACTION_COOKIE;
export const TERMS_COOKIE_NAME = TERMS_COOKIE;

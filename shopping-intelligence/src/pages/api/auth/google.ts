import type { APIRoute } from "astro";
import { env as cloudflareEnv } from "cloudflare:workers";

type RuntimeEnv = { GOOGLE_CLIENT_ID?: string; AUTH_SESSION_SECRET?: string };
type GoogleJwk = JsonWebKey & { kid?: string; alg?: string; use?: string };

function envOf(_locals: unknown): RuntimeEnv {
  return cloudflareEnv as unknown as RuntimeEnv;
}

function decodeBase64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
}

export const POST: APIRoute = async ({ request, locals }) => {
  const env = envOf(locals);
  if (!env.GOOGLE_CLIENT_ID || !env.AUTH_SESSION_SECRET || env.AUTH_SESSION_SECRET.length < 32) {
    return new Response(JSON.stringify({ error: "Google sign-in is not configured yet." }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return new Response(JSON.stringify({ error: "Invalid request origin." }), { status: 403, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  let idToken = "";
  try {
    const body = await request.json() as { credential?: string };
    idToken = typeof body.credential === "string" ? body.credential : "";
  } catch {}
  if (!idToken || idToken.length > 12000) {
    return new Response(JSON.stringify({ error: "A valid Google credential is required." }), { status: 400, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  // Verify the Google-signed ID token locally against Google's published keys.
  // The ID token is never forwarded to Google tokeninfo or stored by this app.
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    return new Response(JSON.stringify({ error: "Invalid Google credential." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  let header: { alg?: string; kid?: string };
  let claims: { aud?: string | string[]; iss?: string; exp?: number; iat?: number; nbf?: number; email_verified?: boolean | string };
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(decodeBase64url(parts[1])));
  } catch {
    return new Response(JSON.stringify({ error: "Invalid Google credential." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (header.alg !== "RS256" || !header.kid) {
    return new Response(JSON.stringify({ error: "Unsupported Google credential." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  const keysResponse = await fetch("https://www.googleapis.com/oauth2/v3/certs", { headers: { Accept: "application/json" } });
  if (!keysResponse.ok) {
    return new Response(JSON.stringify({ error: "Google sign-in verification is temporarily unavailable." }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  const keySet = await keysResponse.json() as { keys?: GoogleJwk[] };
  const jwk = keySet.keys?.find((key) => key.kid === header.kid && key.alg === "RS256" && key.use === "sig");
  if (!jwk) {
    return new Response(JSON.stringify({ error: "Google credential key was not recognised." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  let signatureValid = false;
  try {
    const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    signatureValid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, decodeBase64url(parts[2]) as BufferSource, new TextEncoder().encode(parts[0] + "." + parts[1]) as BufferSource);
  } catch {}
  const audienceMatches = claims.aud === env.GOOGLE_CLIENT_ID || (Array.isArray(claims.aud) && claims.aud.includes(env.GOOGLE_CLIENT_ID));
  const issuerMatches = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";
  const now = Math.floor(Date.now() / 1000);
  const emailVerified = claims.email_verified === true || claims.email_verified === "true";
  if (!signatureValid || !audienceMatches || !issuerMatches || !emailVerified || !claims.exp || claims.exp <= now || (claims.iat && claims.iat > now + 60) || (claims.nbf && claims.nbf > now + 60)) {
    return new Response(JSON.stringify({ error: "Google sign-in could not be validated for this site." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  // Discard all Google claims. The cookie carries only an authenticated flag
  // and expiry; no name, email, Google subject or profile is retained.
  const payload = base64url(new TextEncoder().encode(JSON.stringify({ ok: true, exp: now + 7200 })));
  const signature = await sign(payload, env.AUTH_SESSION_SECRET);
  return new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `__Host-gi-auth=${payload}.${signature}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=7200`
    }
  });
};

import type { APIRoute } from "astro";

type RuntimeEnv = { GOOGLE_CLIENT_ID?: string; AUTH_SESSION_SECRET?: string };

function envOf(locals: App.Locals): RuntimeEnv {
  return ((locals as unknown as { runtime?: { env?: RuntimeEnv } }).runtime?.env ?? {});
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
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

  const verifyUrl = new URL("https://oauth2.googleapis.com/tokeninfo");
  verifyUrl.searchParams.set("id_token", idToken);
  const verified = await fetch(verifyUrl, { headers: { Accept: "application/json" } });
  if (!verified.ok) {
    return new Response(JSON.stringify({ error: "Google could not verify this sign-in." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  const claims = await verified.json() as { aud?: string; iss?: string; exp?: string; email_verified?: string | boolean };
  const expiry = Number(claims.exp ?? 0);
  const issuerOk = claims.iss === "accounts.google.com" || claims.iss === "https://accounts.google.com";
  const emailVerified = claims.email_verified === true || claims.email_verified === "true";
  if (claims.aud !== env.GOOGLE_CLIENT_ID || !issuerOk || !emailVerified || !Number.isFinite(expiry) || expiry * 1000 <= Date.now()) {
    return new Response(JSON.stringify({ error: "Google sign-in could not be validated for this site." }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  // The app deliberately discards the Google claims. The cookie contains only
  // an authenticated flag and expiry; no name, email, Google subject or profile.
  const payload = base64url(new TextEncoder().encode(JSON.stringify({ ok: true, exp: Math.floor(Date.now() / 1000) + 7200 })));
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

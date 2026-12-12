import type { APIRoute } from "astro";
import { env as cloudflareEnv } from "cloudflare:workers";

type RuntimeEnv = { AUTH_SESSION_SECRET?: string };

function envOf(_locals: unknown): RuntimeEnv {
  return cloudflareEnv as unknown as RuntimeEnv;
}

function decodeBase64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function verify(payload: string, signature: string, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, decodeBase64url(signature) as BufferSource, new TextEncoder().encode(payload) as BufferSource);
}

export const GET: APIRoute = async ({ request, locals }) => {
  const secret = envOf(locals).AUTH_SESSION_SECRET;
  const cookie = request.headers.get("Cookie") ?? "";
  const token = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("__Host-gi-auth="))?.slice("__Host-gi-auth=".length);
  if (!secret || secret.length < 32 || !token) {
    return new Response(JSON.stringify({ authenticated: false }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || !(await verify(payload, signature, secret))) {
    return new Response(JSON.stringify({ authenticated: false }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  try {
    const state = JSON.parse(new TextDecoder().decode(decodeBase64url(payload))) as { ok?: boolean; exp?: number };
    const authenticated = state.ok === true && Number(state.exp) * 1000 > Date.now();
    return new Response(JSON.stringify({ authenticated }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return new Response(JSON.stringify({ authenticated: false }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
};

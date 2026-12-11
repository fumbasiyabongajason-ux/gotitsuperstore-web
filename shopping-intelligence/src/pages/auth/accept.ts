import type { APIRoute } from "astro";
import { createTermsCookie, getGoogleAuthEnvironment, isAuthenticated } from "../../lib/google-auth";

export const POST: APIRoute = async ({ request, locals }) => {
  const origin = new URL(request.url);
  const suppliedOrigin = request.headers.get("origin");
  if (suppliedOrigin && suppliedOrigin !== origin.origin) return new Response("Invalid request origin.", { status: 403 });
  if (!await isAuthenticated(request, locals)) return Response.redirect(new URL("/?login=required", origin), 303);
  const config = getGoogleAuthEnvironment(locals);
  if (!config) return new Response("Google sign-in is not configured.", { status: 503 });
  const form = await request.formData();
  if (form.get("agree") !== "yes") return new Response("Please confirm that you have read and agree to the Terms of Use.", { status: 400 });
  return new Response(null, {
    status: 303,
    headers: {
      Location: new URL("/insights/", origin).toString(),
      "Set-Cookie": await createTermsCookie(config.sessionSecret),
      "Cache-Control": "no-store"
    }
  });
};

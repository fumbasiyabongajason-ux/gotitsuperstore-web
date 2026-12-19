import type { APIRoute } from "astro";

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const form = await request.formData();
    if (form.get("accepted") !== "yes") {
      return new Response("Please confirm the terms and privacy notice before continuing.", {
        status: 400,
        headers: { "Cache-Control": "no-store" }
      });
    }

    // Set the browser-session cookie directly on the redirect response. This avoids
    // adapter-specific cookie serialization and keeps consent scoped to this session.
    const headers = new Headers({
      "Location": "/intelligence/insights/",
      "Cache-Control": "no-store",
      "Set-Cookie": "gotit_shopping_agreement_v2=accepted; Path=/intelligence; HttpOnly; Secure; SameSite=Lax"
    });
    return new Response(null, { status: 303, headers });
  } catch {
    return new Response("Agreement submission could not be processed. Please try again.", {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    });
  }
};

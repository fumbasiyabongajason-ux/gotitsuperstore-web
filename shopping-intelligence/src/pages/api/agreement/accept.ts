import type { APIRoute } from "astro";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response("A valid agreement form is required.", { status: 400 });
  }

  if (form.get("accepted") !== "yes") {
    return new Response("Please confirm the terms and privacy notice before continuing.", { status: 400 });
  }

  // No expires or maxAge: this is a browser-session cookie, not persistent consent.
  cookies.set("gotit_shopping_agreement", "accepted", {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/intelligence"
  });

  return Response.redirect(new URL("/intelligence/insights/", url), 303);
};

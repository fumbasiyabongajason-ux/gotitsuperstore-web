import type { APIRoute } from "astro";

export const prerender = false;

type RuntimeEnvironment = {
  runtime?: {
    env?: {
      SEARCH_CONSOLE_CLIENT_ID?: string;
      SEARCH_CONSOLE_CLIENT_SECRET?: string;
      SEARCH_CONSOLE_REFRESH_TOKEN?: string;
      SEARCH_CONSOLE_SITE_URL?: string;
    };
  };
};

function dateOnly(date: Date) {
  return date.toISOString().slice(0, 10);
}

export const GET: APIRoute = async ({ locals }) => {
  const env = (locals as RuntimeEnvironment).runtime?.env;
  const clientId = env?.SEARCH_CONSOLE_CLIENT_ID;
  const clientSecret = env?.SEARCH_CONSOLE_CLIENT_SECRET;
  const refreshToken = env?.SEARCH_CONSOLE_REFRESH_TOKEN;
  const siteUrl = env?.SEARCH_CONSOLE_SITE_URL;

  if (!clientId || !clientSecret || !refreshToken || !siteUrl) {
    return Response.json({
      status: "not_configured",
      configured: false,
      required: [
        "SEARCH_CONSOLE_CLIENT_ID",
        "SEARCH_CONSOLE_CLIENT_SECRET",
        "SEARCH_CONSOLE_REFRESH_TOKEN",
        "SEARCH_CONSOLE_SITE_URL"
      ]
    }, { headers: { "cache-control": "no-store" } });
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token"
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!tokenResponse.ok) {
      return Response.json({ status: "authentication_error", configured: true,
        message: "Google rejected the Search Console credentials. Check the OAuth client and refresh token." },
        { status: 502, headers: { "cache-control": "no-store" } });
    }
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) throw new Error("Google did not return an access token.");

    // Search Console data is delayed; use a complete 28-day window ending three days ago.
    const end = new Date();
    end.setUTCDate(end.getUTCDate() - 3);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 27);
    const queryUrl = "https://searchconsole.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(siteUrl) + "/searchAnalytics/query";
    const reportResponse = await fetch(queryUrl, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token.access_token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        startDate: dateOnly(start),
        endDate: dateOnly(end),
        type: "web",
        aggregationType: "auto"
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!reportResponse.ok) {
      return Response.json({ status: "property_error", configured: true,
        message: "Google credentials worked, but the Search Console property could not be queried. Check property access and the exact property URL." },
        { status: 502, headers: { "cache-control": "no-store" } });
    }
    const report = await reportResponse.json() as {
      rows?: Array<{ clicks?: number; impressions?: number; ctr?: number; position?: number }>;
    };
    const row = report.rows?.[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    return Response.json({
      status: "connected",
      configured: true,
      siteUrl,
      period: { startDate: dateOnly(start), endDate: dateOnly(end) },
      metrics: {
        clicks: Math.round(row.clicks ?? 0),
        impressions: Math.round(row.impressions ?? 0),
        ctr: Number((row.ctr ?? 0).toFixed(4)),
        position: Number((row.position ?? 0).toFixed(1))
      },
      checkedAt: new Date().toISOString()
    }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "unavailable", configured: true,
      message: "Search Console could not be reached. Retry later and check the configured credentials." },
      { status: 502, headers: { "cache-control": "no-store" } });
  }
};

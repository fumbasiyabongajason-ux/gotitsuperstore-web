# Got It Shopping Intelligence custom subdomain setup

The Cloudflare Pages project is already associated with the custom hostname:

- Hostname: `intelligence.gotitsuperstore.co.za`
- Pages project: `gotit-shopping-intelligence`
- Pages target: `gotit-shopping-intelligence.pages.dev`
- Current Cloudflare status: pending DNS validation because the CNAME record is not set.

## DNS record to add

At the DNS provider that is authoritative for `gotitsuperstore.co.za` (Host Africa only if its DNS nameservers are currently authoritative), add this record:

| Field | Value |
|---|---|
| Type | `CNAME` |
| Name / Host | `intelligence` |
| Target / Points to | `gotit-shopping-intelligence.pages.dev` |
| TTL | Automatic / provider default |

Do not change the domain's nameservers. Do not change or delete the root `@` record, `www`, mail records, or any existing mall records. If a record named `intelligence` already exists, inspect it before replacing anything.

Cloudflare Pages supports a custom subdomain with an external DNS provider: the DNS provider only needs the CNAME to the Pages `*.pages.dev` hostname. The custom domain must first be associated with the Pages project—which has already been done here. See [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/).

## After adding the CNAME

1. Allow DNS propagation.
2. Re-check the Pages project's Custom Domains panel/API; the domain should move from pending verification to active after Cloudflare validates DNS and provisions TLS.
3. Open `https://intelligence.gotitsuperstore.co.za` and verify the homepage, search, product routes, insights, contact, privacy, terms, robots and sitemap.
4. Set the exact verified Search Console property to the final hostname and complete OAuth credentials.
5. Keep the existing mall at `https://gotitsuperstore.co.za/` unchanged.

The free `https://gotit-shopping-intelligence.pages.dev` hostname remains available as a fallback. Do not configure a redirect from it until the custom hostname is active and the production deployment has passed smoke tests.

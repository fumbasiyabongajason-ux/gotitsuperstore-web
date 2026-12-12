# Got It Shopping Intelligence — same-domain path integration

The public app remains deployed as the separate Cloudflare Worker:

- Worker: `gotit-shopping-intelligence`
- Worker origin: `https://gotit-shopping-intelligence.fumbasiyabongajason.workers.dev`
- Public URL: `https://gotitsuperstore.co.za/intelligence/`
- Database: dedicated Neon project `GotItShoppingIntelligence`

## Routing

Netlify serves the existing mall domain and proxies only the Intelligence path to the Worker:

```toml
[[redirects]]
  from = "/intelligence"
  to = "/intelligence/"
  status = 301

[[redirects]]
  from = "/intelligence/"
  to = "https://gotit-shopping-intelligence.fumbasiyabongajason.workers.dev/intelligence/"
  status = 200
  force = true

[[redirects]]
  from = "/intelligence/*"
  to = "https://gotit-shopping-intelligence.fumbasiyabongajason.workers.dev/intelligence/:splat"
  status = 200
  force = true
```

The app is built with Astro base path `/intelligence`; internal page links, API requests, static assets, canonical URLs and sitemap entries must retain that prefix.

## DNS and mall protection

No DNS changes are needed. Do not change or delete the root `@` record, `www`, nameservers, mail records, or any existing mall records. The mall's homepage, login, content, 50-store grid and retailer destinations remain as they are. Only one Intelligence Office button is added to the authenticated mall shop navigation.

The Worker origin remains available as a technical fallback, but public links and canonical URLs use the mall path.

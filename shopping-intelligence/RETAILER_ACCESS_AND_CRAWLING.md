# Retailer access and compliant collection plan

Reviewed 6 December 2026 against the 50 retailers currently listed in `src/data/retailers.json`.

## Non-negotiable collection rules

1. Prefer retailer-owned APIs and feeds, then approved affiliate-network feeds, then retailer-supplied CSV/XML/JSON feeds, then licensed third-party data providers.
2. A retailer's `robots.txt` is a crawler instruction, not a grant of commercial reuse rights. It does not override terms of service, contracts, copyright/database rights, privacy rules, rate limits or anti-bot controls.
3. We do not bypass login walls, CAPTCHAs, bot challenges, paywalls, geo restrictions, WAFs, or explicit disallow rules. No proxy rotation or identity spoofing to evade blocks.
4. Public page retrieval is not automatically permission for systematic commercial extraction. Automated collection is enabled only after documented permission/legal review and a source-specific policy configuration.
5. Every offer records source, market, observation time, currency, availability evidence and freshness. Unknown/stale is displayed as unknown, never guessed.
6. The source registry entries are candidates only: all are inserted with `permitted=false` and `enabled=false`. Credentials alone do not change those flags.

## Verified official program routes (not approval guarantees)

- **eBay** — Buy/Browse API. Production Buy API access is partner-only and requires application/approval. https://developer.ebay.com/api-docs/buy/static/buy-requirements.html
- **Etsy** — Open API v3. Commercial Access requires an existing approved app and manual review; Seller App access is limited to the developer's own shop. https://developers.etsy.com/documentation/
- **Amazon** — Creators API is the supported successor to PA-API 5. Access requires Associates eligibility. Amazon's operating policies specifically restrict aggregation/analysis/reuse without express prior written approval. We must obtain that approval before using Amazon product content in a cross-retailer comparison engine. https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction
- **Booking.com** — Demand API requires managed affiliate partnership, Partner Centre access, API key and affiliate ID. Its data is travel inventory, not ordinary retail goods. https://developers.booking.com/demand/docs/getting-started/prerequisites
- **Rakuten** — Rakuten Advertising publisher feeds are a possible merchant-by-merchant route; this is not the same thing as a public product API for Rakuten.com marketplace.

## Affiliate-network strategy

For ASOS, Zalando, Decathlon, Nike, H&M, Zara, Uniqlo, Sephora, Wayfair, Newegg, iHerb, MyProtein, Gymshark, Farfetch, Mytheresa, Net-a-Porter, Selfridges, Cult Beauty, Lookfantastic, Space NK, The Body Shop, LEGO, IKEA, Costco, Takealot, AliExpress, Trendyol and other eligible merchants, check merchant availability and feed rights inside publisher accounts with Awin, CJ, Impact and Rakuten Advertising. Merchant participation is not guaranteed; a network API does not mean every merchant feed is available. Awin documents publisher product-feed APIs for feeds available to the publisher's partnerships: https://www.awin.com/us/faqs and https://help.awin.com/apidocs/retail-publisher-productapidocumentation-1

## Retailer-by-retailer status

See `src/data/retailer-access-matrix.json` for all 50 names, domains, recommended integration route, approval status and policy evidence. Rows marked as affiliate-network candidates are research leads, not verified live feeds. The remaining rows require a direct retailer partnership or a licensed feed source.

## Bot access policy

We can implement a polite, transparent crawler only for sources whose written terms/permission allow it:
- fetch and cache `robots.txt` before collection and obey applicable disallow/crawl-delay directives;
- use an identified User-Agent with contact URL/email;
- enforce per-host concurrency and rate limits, exponential backoff, Retry-After, conditional requests (ETag/Last-Modified), and immediate stop on 401/403/429 or challenge pages;
- collect only permitted public product fields and retain source URL and timestamps;
- do not scrape checkout, customer accounts, private data, reviews or personal information;
- no stealth, CAPTCHA solving, proxy rotation, header impersonation or bypass.

The engine currently uses approved API/feed adapters. Do not enable a general web scraper merely because a URL appears in robots.txt.

## Credential handoff

When ready, credentials belong in GitHub Actions secrets and Cloudflare Pages secrets, never this repository. Keep separate credentials per provider. Add publisher IDs, advertiser/feed IDs, API keys and approved scope details only after provider acceptance.

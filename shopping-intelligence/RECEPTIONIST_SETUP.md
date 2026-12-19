# Got It Receptionist setup

The homepage Reception Desk is restricted to Got It Shopping Intelligence and the canonical 50 retailers in `src/data/retailers.json` (the mall's source of truth is `STORES.md`).

## Enable the OpenAI connection later

1. Create an API key in the OpenAI Platform.
2. In Cloudflare, open **Workers & Pages → gotit-shopping-intelligence → Settings → Variables and Secrets**.
3. Add `OPENAI_API_KEY` as a **Secret**, not a plain variable. Never put it in client-side JavaScript, Astro public variables, GitHub commits or `wrangler.jsonc`.
4. Optionally add `OPENAI_MODEL` as a plain variable to override the default `gpt-6-luna` model.
5. Deploy the Worker after the secret is saved, then test the Reception Desk.

The server calls the OpenAI Responses API with its web-search tool. The API key is used only on the Worker. Requests set `store: false`; the browser keeps a short conversation only in page memory and does not write chat history to the Neon database.

## Scope and evidence rules

- The receptionist may discuss only this Intelligence website and the 50 stores in the Got It Superstore mall.
- It must refuse unrelated questions.
- It can explain retailer identity, business location, categories, public policies and products.
- Price comparisons must match the exact product/variant/condition and market. It must cite current evidence, distinguish currency and shipping, and say when evidence is insufficient.
- Public web search does not equal direct retailer inventory access. The OpenAI key does not grant Etsy, Amazon, Booking.com or any other retailer API permission.
- Got It Superstore is a curated mall and does not itself sell, stock, ship or fulfil retailer orders.

## Not yet connected

Until `OPENAI_API_KEY` is added as a Cloudflare Worker Secret, the Reception Desk interface is visible but the API responds with a clear setup message. No API key is required to build the site.

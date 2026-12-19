# Got It Superstore Receptionist (isolated)

A standalone Cloudflare Worker and page for the Got It Superstore Reception Desk.

## Isolation boundaries
- Worker name: `gotit-superstore-receptionist`
- Public URL: `https://gotit-superstore-receptionist.fumbasiyabongajason.workers.dev/`
- Independent from the `shopping-intelligence/` application and its Worker.
- Does not modify the mall, Intelligence app, their databases, routes, or deployments.
- Later mall integration should be a single outbound button/link only.

## Scope
The receptionist answers only questions about:
1. Got It Superstore mall.
2. Got It Shopping Intelligence.
Unrelated questions are declined. It does not claim unverified prices, stock, delivery terms, or policies.

## AI
Uses the Cloudflare Workers AI binding (no OpenAI key or browser-visible credentials). Model: `@cf/zai-org/glm-4.7-flash`. AI inference usage is subject to Cloudflare account limits and pricing.

## Deploy
`npx wrangler deploy` from this directory. The Cloudflare Worker must have an AI binding named `AI`.

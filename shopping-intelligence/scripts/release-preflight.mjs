import { readFile, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const failures = [];
const appEnv = await read(".env.example");
const workerEnv = await read("worker/.env.example");
const wrangler = JSON.parse(await read("wrangler.jsonc"));
const workflow = await read("../.github/workflows/shopping-intelligence-ci.yml");
const deployWorkflow = await read("../.github/workflows/shopping-intelligence-pages-deploy.yml");
const previewWorkflow = await read("../.github/workflows/shopping-intelligence-pages-preview.yml");
const workerWorkflow = await read("../.github/workflows/shopping-intelligence-worker.yml");
const claim = await read("src/pages/api/worker/claim.ts");
const heartbeat = await read("src/pages/api/worker/heartbeat.ts");
const enqueue = await read("src/pages/api/worker/enqueue.ts");
const scheduler = await read("src/pages/api/worker/schedule.ts");
const worker = await read("worker/src/index.mjs");
const enginePlan = await read("ENGINE_EXECUTION_PLAN.md");
const searchConsoleRoute = await read("src/pages/api/search-console.json.ts");
const appEnvExample = await read(".env.example");
const sitemapRoute = await read("src/pages/sitemap.xml.ts");
const robotsRoute = await read("src/pages/robots.txt.ts");
const middleware = await read("src/middleware.ts");
const homepage = await read("src/pages/index.astro");
const dashboardPage = await read("src/pages/dashboard.astro");
const productPage = await read("src/pages/[market]/products/[id].astro");
const affiliateDisclosure = await read("src/pages/affiliate-disclosure.astro");

const hasEmptyEnv = (content, key) => content.split(/\r?\n/).some((line) => line.trim() === `${key}=`);
for (const key of ["DATABASE_URL", "WORKER_SHARED_SECRET"]) {
  if (!hasEmptyEnv(appEnv, key)) failures.push(`App .env.example must contain an empty ${key} placeholder.`);
}
for (const key of ["WORKER_API_BASE_URL", "WORKER_SHARED_SECRET"]) {
  if (!workerEnv.split(/\r?\n/).some((line) => line.trim().startsWith(`${key}=`))) failures.push(`Worker .env.example is missing ${key}.`);
}
if (wrangler.name !== "gotit-shopping-intelligence" || !wrangler.compatibility_flags?.includes("nodejs_compat")) {
  failures.push("Cloudflare deployment config does not match the isolated Node-compatible app.");
}
if (!workflow.includes('paths: ["shopping-intelligence/**", ".github/workflows/shopping-intelligence-ci.yml"]')) {
  failures.push("Shopping Intelligence CI must remain path-scoped to this isolated app.");
}
if (!claim.includes("source.permitted = true") || !claim.includes("source.enabled = true")) {
  failures.push("Worker claim must re-check source permission and enabled state.");
}
if (!enqueue.includes('new Set(["ingest_feed", "refresh_exchange_rates", "generate_editorial"])')) {
  failures.push("Queue must accept only job types with registered execution handlers.");
}
if (!scheduler.includes("'ebay-browse-v1','merchant-csv-v1'")) {
  failures.push("Scheduler must restrict retailer ingestion to implemented adapters.");
}
if (!worker.includes("merchant-csv-v1") || !worker.includes("ebay-browse-v1") ||
    !worker.includes("MAX_JOBS_PER_RUN") || !worker.includes("idleExitMs") ||
    !worker.includes("/api/worker/heartbeat") || !heartbeat.includes("lease_expires_at")) {
  failures.push("Worker must register supported adapters and exit after a bounded batch.");
}
if (!workerWorkflow.includes("schedule:") || !workerWorkflow.includes("MAX_JOBS_PER_RUN") ||
    !workerWorkflow.includes("WORKER_SHARED_SECRET")) {
  failures.push("GitHub Actions worker must run scheduled bounded batches with secret-based auth.");
}
if (!deployWorkflow.includes("workflow_dispatch:") || !deployWorkflow.includes("github.ref == 'refs/heads/main'") ||
    !deployWorkflow.includes("confirm_production == 'DEPLOY'") || !deployWorkflow.includes("command: deploy")) {
  failures.push("Workers production deploy must be restricted to main, explicitly confirmed and target the isolated Worker.");
}
if (!previewWorkflow.includes("workflow_dispatch:") ||
    !previewWorkflow.includes("github.ref == 'refs/heads/feat/global-shopping-intelligence'") ||
    !previewWorkflow.includes("confirm_preview == 'PREVIEW'") ||
    !previewWorkflow.includes("--branch=feat/global-shopping-intelligence")) {
  failures.push("Pages preview deploy must be restricted to the feature branch and require explicit preview confirmation.");
}
if (!/one consolidated PR/i.test(enginePlan)) failures.push("Integrated engine delivery contract is missing.");
for (const key of ["SEARCH_CONSOLE_CLIENT_ID", "SEARCH_CONSOLE_CLIENT_SECRET", "SEARCH_CONSOLE_REFRESH_TOKEN", "SEARCH_CONSOLE_SITE_URL"]) {
  if (!hasEmptyEnv(appEnvExample, key)) failures.push(`App .env.example must contain an empty ${key} placeholder.`);
}
if (!searchConsoleRoute.includes("webmasters.readonly") && !searchConsoleRoute.includes("searchAnalytics/query")) {
  failures.push("Search Console read-only reporting integration is missing.");
}
if (!sitemapRoute.includes("verification_status = 'verified'") || !sitemapRoute.includes("interval '7 days'")) {
  failures.push("XML sitemap must include only products with recent verified price evidence.");
}
if (!robotsRoute.includes("Sitemap:") || !robotsRoute.includes("Disallow: /intelligence/dashboard") ||
    !robotsRoute.includes("gotit-shopping-intelligence.fumbasiyabongajason.workers.dev") || !robotsRoute.includes("Disallow: /")) {
  failures.push("Crawler directives must publish the production sitemap, block private routes and disallow preview indexing.");
}
if (!middleware.includes("gotit-shopping-intelligence.fumbasiyabongajason.workers.dev") || !middleware.includes('response.headers.set("X-Robots-Tag", "noindex, nofollow")')) {
  failures.push("Preview deployments must receive a noindex response header.");
}
if (!homepage.includes('<link rel="canonical" href={canonical} />')) {
  failures.push("Homepage canonical URL is missing.");
}
if (!dashboardPage.includes("payload.catalogue?.products") ||
    !dashboardPage.includes("payload.sources?.active") ||
    !dashboardPage.includes('payload.status !== "connected"')) {
  failures.push("Dashboard must map the live API response shape and connected Search Console status.");
}
if (!productPage.includes("offer.affiliate_url || offer.product_url") ||
    !productPage.includes("/affiliate-disclosure") ||
    !affiliateDisclosure.includes("we may receive a commission")) {
  failures.push("Affiliate links must use approved destinations and disclose commission relationships.");
}


const editorialMigration = await read("db/migrations/0009_editorial_publication.sql");
const insightsIndex = await read("src/pages/insights/index.astro");
const insightsArticle = await read("src/pages/insights/[slug].astro");
const aboutPage = await read("src/pages/about.astro");
const servicesPage = await read("src/pages/services.astro");
const contactPage = await read("src/pages/contact.astro");
const privacyPage = await read("src/pages/privacy.astro");
const termsPage = await read("src/pages/terms.astro");
const agreementGate = await read("src/components/AgreementGate.astro");
const agreementAcceptRoute = await read("src/pages/api/agreement/accept.ts");
const saveEditorialRoute = await read("src/pages/api/worker/save-editorial.ts");
const editorialWorkerAdapter = await read("worker/src/adapters/editorial.mjs");
const customDomainGuide = await read("CUSTOM_DOMAIN_SETUP.md");
const ownerSetup = await read("FINAL_OWNER_SETUP.md");
if (!homepage.includes("publicly available web sources") || !homepage.includes("current, publicly verifiable price evidence") ||
    !productPage.includes("cheapestOffer.retailer_name")) {
  failures.push("Public pages must foreground source-linked web research and keep exact-product price claims evidence-gated.");
}
if (![aboutPage, servicesPage, contactPage, privacyPage, termsPage].every((page) => page.includes("2023/224652/07"))) {
  failures.push("Public company and policy pages must retain the verified CIPC registration number.");
}
if (!aboutPage.includes("Got It Superstore") || !aboutPage.includes("gotitsuperstore.co.za") || !aboutPage.includes("2023/224652/07") || aboutPage.includes("Siyabonga Fumba")) {
  failures.push("The About company-details page must retain Got It Superstore, its website and CIPC registration number without the personal name.");
}
if (homepage.includes("receptionist") || insightsIndex.includes("AgreementGate") || insightsArticle.includes("AgreementGate") || homepage.includes("gotit_shopping_agreement_v2") || insightsIndex.includes("gotit_shopping_agreement_v2") || insightsArticle.includes("gotit_shopping_agreement_v2")) {
  failures.push("Receptionist UI and its agreement gate must remain removed from the public Intelligence pages.");
}
if (!homepage.includes("Astro.cookies.get(\"gotit_shopping_agreement_v2\")") || !insightsIndex.includes("Astro.cookies.get(\"gotit_shopping_agreement_v2\")") || !insightsArticle.includes("Astro.cookies.get(\"gotit_shopping_agreement_v2\")") || !agreementGate.includes('method="post"') || !agreementGate.includes('name="accepted" value="yes" type="checkbox" required') || !agreementAcceptRoute.includes('gotit_shopping_agreement_v2=accepted; Path=/intelligence; HttpOnly; Secure; SameSite=Lax') || !agreementAcceptRoute.includes("status: 303") || !agreementAcceptRoute.includes('"Location": "/intelligence/insights/"')) {
  failures.push("The welcome and research routes must enforce the server-side session-cookie terms acknowledgement gate.");
}
if (!privacyPage.includes("POPIA") || !privacyPage.includes("GDPR") || !privacyPage.includes("CCPA/CPRA") || !privacyPage.includes("Information Officer")) {
  failures.push("The privacy notice must cover POPIA and applicable international privacy rights and contact route.");
}
if (!contactPage.includes("24–48 hours")) failures.push("Contact page must match the existing Got It Superstore response window.");
if (!editorialMigration.includes("enforce_editorial_publication_evidence") ||
    !editorialMigration.includes("use_permission") ||
    !insightsIndex.includes("status = 'published'") ||
    !insightsArticle.includes("editorial_sources")) {
  failures.push("Editorial publication must be evidence-linked and publish only approved, non-expired articles.");
}
if (!sitemapRoute.includes("editorial_articles") || !sitemapRoute.includes("status = 'published'")) {
  failures.push("Sitemap must include published editorial articles only.");
}


if (!saveEditorialRoute.includes("INSERT INTO editorial_articles") ||
    !saveEditorialRoute.includes("INSERT INTO editorial_sources") ||
    !saveEditorialRoute.includes("editorial_use_permission") ||
    !editorialWorkerAdapter.includes("saved.article?.id")) {
  failures.push("Editorial worker must save drafts and source evidence into the public editorial pipeline.");
}
if (!ownerSetup.includes("DATABASE_URL") || !ownerSetup.includes("WORKER_SHARED_SECRET") || !ownerSetup.includes("gotitsuperstore.co.za/intelligence/")) {
  failures.push("Final owner setup checklist must cover credentials and the selected subdomain.");
}
if (!customDomainGuide.includes("gotitsuperstore.co.za/intelligence/") ||
    !customDomainGuide.includes("gotit-shopping-intelligence.fumbasiyabongajason.workers.dev") ||
    !customDomainGuide.includes("Do not change or delete the root")) {
  failures.push("Custom domain handoff must preserve the existing mall DNS and document the exact Pages CNAME.");
}

const migrationDir = new URL("db/migrations/", root);
const migrationFiles = (await readdir(migrationDir)).filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
const expected = Array.from({ length: 13 }, (_, index) => String(index + 1).padStart(4, "0"));
const actual = migrationFiles.map((name) => name.slice(0, 4));
if (JSON.stringify(actual) !== JSON.stringify(expected)) {
  failures.push(`Expected ordered migrations 0001–0013; found ${migrationFiles.join(", ") || "none"}.`);
}

if (failures.length) {
  console.error("Shopping Intelligence release preflight failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Shopping Intelligence release preflight passed: isolated Cloudflare Workers and GitHub Actions worker, secret placeholders, source gates, registered jobs and ordered migrations verified.");
}

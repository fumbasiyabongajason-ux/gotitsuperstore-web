import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const failures = [];
const requireText = (text, pattern, message) => { if (!pattern.test(text)) failures.push(message); };

const appEnv = await read(".env.example");
const workerEnv = await read("worker/.env.example");
const wrangler = await read("wrangler.jsonc");
const workflow = await read("../.github/workflows/shopping-intelligence-ci.yml");
const claim = await read("src/pages/api/worker/claim.ts");
const scheduler = await read("src/pages/api/worker/schedule.ts");
const worker = await read("worker/src/index.mjs");
const enginePlan = await read("ENGINE_EXECUTION_PLAN.md");

for (const key of ["DATABASE_URL", "WORKER_SHARED_SECRET"]) {
  requireText(appEnv, new RegExp(`^\\s*${key}=\\s*$`, "m"), `App .env.example must contain an empty ${key} placeholder.`);
}
for (const key of ["WORKER_API_BASE_URL", "WORKER_SHARED_SECRET"]) {
  requireText(workerEnv, new RegExp(`^\\s*${key}=`, "m"), `Worker .env.example is missing ${key}.`);
}
requireText(wrangler, /"name"\\s*:\\s*"gotit-shopping-intelligence"/, "Cloudflare Pages project name does not match the isolated app.");
requireText(wrangler, /"nodejs_compat"/, "Cloudflare Node.js compatibility is not enabled.");
requireText(workflow, /paths:\\s*\[\s*"shopping-intelligence\\/\\*\\*"\s*,\s*"\\.github\\/workflows\\/shopping-intelligence-ci\\.yml"\s*\]/, "Shopping Intelligence CI must remain path-scoped to this isolated app.");
requireText(claim, /source\\.permitted\\s*=\\s*true\\s+AND\\s+source\\.enabled\\s*=\\s*true/, "Worker claim must re-check source permission and enabled state.");
requireText(scheduler, /'ebay-browse-v1','merchant-csv-v1'/, "Scheduler must restrict retailer ingestion to implemented adapters.");
requireText(worker, /merchant-csv-v1/ and /ebay-browse-v1/, "Worker must register the supported retailer adapters.");
requireText(enginePlan, /one consolidated PR/i, "Integrated engine delivery contract is missing.");

const migrationDir = new URL("db/migrations/", root);
const migrationFiles = (await readdir(migrationDir)).filter((name) => /^\\d{4}_.+\\.sql$/.test(name)).sort();
const expected = Array.from({ length: 7 }, (_, index) => String(index + 1).padStart(4, "0"));
const actual = migrationFiles.map((name) => name.slice(0, 4));
if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push(`Expected ordered migrations 0001–0007; found ${migrationFiles.join(", ") || "none"}.`);

if (failures.length) {
  console.error("Shopping Intelligence release preflight failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Shopping Intelligence release preflight passed: isolated deployment config, secret placeholders, source gates, supported adapters and ordered migrations verified.");
}

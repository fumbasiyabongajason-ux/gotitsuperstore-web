const apiBaseUrl = required("WORKER_API_BASE_URL").replace(/\/$/, "");
const secret = required("WORKER_SHARED_SECRET");
const workerId = process.env.WORKER_ID || `worker-${process.pid}`;
const pollIntervalMs = boundedNumber(process.env.POLL_INTERVAL_MS, 5000, 1000, 60000);
const leaseSeconds = boundedNumber(process.env.LEASE_SECONDS, 180, 30, 900);
let stopping = false;

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function boundedNumber(value, fallback, min, max) {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.floor(parsed))) : fallback;
}

async function request(path, body) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Worker API ${path} returned ${response.status}: ${payload.error ?? "request failed"}`);
  return payload;
}

import { runEbayBrowseJob } from "./adapters/ebay-browse.mjs";

// The adapter is code-ready but the database source remains disabled until
// eBay access and applicable data-use terms are approved.
const handlers = new Map([
  ["ingest_feed", job => runEbayBrowseJob(job, { apiRequest: request })]
]);

async function execute(job) {
  const handler = handlers.get(job.job_type);
  if (!handler) {
    throw new Error(`No approved adapter is registered for job type: ${job.job_type}`);
  }
  return handler(job);
}

async function processOne() {
  const claimed = await request("/api/worker/claim", {
    worker_id: workerId,
    lease_seconds: leaseSeconds
  });
  const job = claimed.job;
  if (!job) return false;

  try {
    const result = await execute(job);
    await request("/api/worker/finish", {
      job_id: job.id,
      worker_id: workerId,
      outcome: result?.partial ? "partial" : "succeeded",
      result: result ?? {}
    });
  } catch (error) {
    await request("/api/worker/finish", {
      job_id: job.id,
      worker_id: workerId,
      outcome: "failed",
      error_summary: error instanceof Error ? error.message : "Unknown worker error",
      retry_delay_seconds: Math.min(3600, 30 * 2 ** Math.min(job.attempt_count ?? 1, 6))
    });
  }
  return true;
}

process.on("SIGTERM", () => { stopping = true; });
process.on("SIGINT", () => { stopping = true; });

console.log(`Shopping Intelligence worker ${workerId} started; adapters registered: ${handlers.size}`);

while (!stopping) {
  try {
    const processed = await processOne();
    if (!processed) await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
  } catch (error) {
    console.error("Worker loop error:", error instanceof Error ? error.message : "unknown error");
    await new Promise(resolve => setTimeout(resolve, Math.min(30000, pollIntervalMs * 2)));
  }
}

console.log(`Shopping Intelligence worker ${workerId} stopped cleanly`);

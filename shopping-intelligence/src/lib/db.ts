import { neon } from "@neondatabase/serverless";
import { env as cloudflareEnv } from "cloudflare:workers";

type RuntimeEnv = { DATABASE_URL?: string };

export function getDatabase(_locals?: unknown) {
  const runtimeConnection = (cloudflareEnv as unknown as RuntimeEnv).DATABASE_URL;
  const buildConnection = (globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }).process?.env?.DATABASE_URL;
  const connectionString = runtimeConnection ?? buildConnection;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured for this deployment.");
  }
  return neon(connectionString);
}

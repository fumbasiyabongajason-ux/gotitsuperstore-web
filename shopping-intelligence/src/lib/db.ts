import { neon } from "@neondatabase/serverless";
import { env } from "cloudflare:workers";

type RuntimeBindings = { DATABASE_URL?: string };
const bindings = env as unknown as RuntimeBindings;

export function getDatabase() {
  const connectionString = bindings.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured for this deployment.");
  }
  return neon(connectionString);
}

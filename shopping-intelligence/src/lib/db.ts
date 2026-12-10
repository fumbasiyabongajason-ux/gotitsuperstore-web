import { neon } from "@neondatabase/serverless";

type CloudflareLocals = {
  runtime?: {
    env?: {
      DATABASE_URL?: string;
    };
  };
};

export function getDatabase(locals: unknown) {
  const runtimeConnection = (locals as CloudflareLocals).runtime?.env?.DATABASE_URL;
  const buildConnection = (globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }).process?.env?.DATABASE_URL;
  const connectionString = runtimeConnection ?? buildConnection;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured for this deployment.");
  }
  return neon(connectionString);
}

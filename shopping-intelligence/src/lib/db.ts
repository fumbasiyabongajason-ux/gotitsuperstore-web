import { neon } from "@neondatabase/serverless";

type CloudflareLocals = {
  runtime?: {
    env?: {
      DATABASE_URL?: string;
    };
  };
};

export function getDatabase(locals: unknown) {
  const connectionString = (locals as CloudflareLocals).runtime?.env?.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured for this deployment.");
  }
  return neon(connectionString);
}

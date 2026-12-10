export type WorkerEnvironment = {
  runtime?: {
    env?: {
      DATABASE_URL?: string;
      WORKER_SHARED_SECRET?: string;
    };
  };
};

export function getWorkerEnvironment(locals: unknown) {
  const env = (locals as WorkerEnvironment).runtime?.env;
  if (!env?.DATABASE_URL) throw new Error("DATABASE_URL is not configured.");
  if (!env.WORKER_SHARED_SECRET) throw new Error("WORKER_SHARED_SECRET is not configured.");
  return { databaseUrl: env.DATABASE_URL, secret: env.WORKER_SHARED_SECRET };
}

export async function isAuthorizedWorker(request: Request, expectedSecret: string) {
  const supplied = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${expectedSecret}`;
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected))
  ]);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

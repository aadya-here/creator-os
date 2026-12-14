import "server-only";

/** Read a required server env var, failing loudly at call time (not at import) so the landing page builds without auth configured. */
export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

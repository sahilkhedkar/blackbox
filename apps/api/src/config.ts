export interface ApiConfig { port: number; authSecret: string; nodeEnv: string; }

export function loadApiConfig(env: Record<string, string | undefined> = ((globalThis as { Bun?: { env: Record<string, string | undefined> } }).Bun?.env ?? {})): ApiConfig {
  const authSecret = env.BETTER_AUTH_SECRET;
  if (!authSecret || authSecret.length < 32) throw new Error("BETTER_AUTH_SECRET_must_be_at_least_32_characters");
  const port = Number(env.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("API_PORT_must_be_valid");
  return { port, authSecret, nodeEnv: env.NODE_ENV ?? "development" };
}

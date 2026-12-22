import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";

const runtimeEnv = (globalThis as { Bun?: { env?: Record<string, string | undefined> } }).Bun?.env;

export function createDatabase(url = runtimeEnv?.DATABASE_URL ?? "postgres://blackbox:blackbox@localhost:5432/blackbox") {
  const client = postgres(url);
  return { client, db: drizzle(client, { schema }) };
}

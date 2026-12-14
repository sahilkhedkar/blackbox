import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";

export function createDatabase(url = Bun.env.DATABASE_URL ?? "postgres://blackbox:blackbox@localhost:5432/blackbox") {
  const client = postgres(url);
  return { client, db: drizzle(client, { schema }) };
}

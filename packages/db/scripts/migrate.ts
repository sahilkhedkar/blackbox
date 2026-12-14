import postgres from "postgres";

const url = Bun.env.DATABASE_URL ?? "postgres://blackbox:blackbox@localhost:5432/blackbox";
const client = postgres(url);
const migration = await Bun.file(new URL("../migrations/0001_initial.sql", import.meta.url)).text();
await client.unsafe(migration);
await client.end();
console.log("Applied 0001_initial.sql");

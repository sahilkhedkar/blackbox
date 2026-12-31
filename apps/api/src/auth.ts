import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { createDatabase, users, authSessions, authAccounts, authVerifications } from "@blackbox/db";

export function createAuth(db: ReturnType<typeof createDatabase>["db"], secret: string) {
  return betterAuth({
    secret,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications
      },
      transaction: true
    }),
    emailAndPassword: { enabled: true },
    advanced: { database: { joins: true } }
  });
}

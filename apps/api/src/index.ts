import { createDatabase } from "@blackbox/db";
import { createAuth } from "./auth.ts";
import { createApi } from "./app.ts";
import { loadApiConfig } from "./config.ts";

const config = loadApiConfig();
const { db } = createDatabase();
const auth = createAuth(db, config.authSecret);
const app = createApi({ resolveSession: async (headers) => {
  const session = await auth.api.getSession({ headers });
  return session ? { user: session.user, session: session.session } : null;
} });

app.mount(auth.handler).listen(config.port);
console.log(`Blackbox API listening on http://localhost:${config.port}`);

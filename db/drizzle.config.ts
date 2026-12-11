import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { defineConfig } from "drizzle-kit";

// drizzle-kit loads this file as CommonJS, so no import.meta here. `npm run db:push`
// runs inside the db workspace, so cwd is db/ and the default file is db/local.db.
const url = process.env.DATABASE_URL || pathToFileURL(resolve(process.cwd(), "local.db")).href;

export default defineConfig({
  dialect: "turso",
  schema: "./schema.ts",
  out: "./migrations",
  dbCredentials: { url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined },
});

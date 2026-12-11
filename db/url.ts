import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DB_DIR = dirname(fileURLToPath(import.meta.url));

/**
 * The database URL: `DATABASE_URL` if set (Turso in production: `libsql://...`),
 * otherwise the local file `db/local.db`, resolved from this folder so it works from any cwd.
 */
export function databaseUrl(): string {
  return process.env.DATABASE_URL || pathToFileURL(resolve(DB_DIR, "local.db")).href;
}

/** Turso auth token; not needed for a local file. */
export function databaseAuthToken(): string | undefined {
  return process.env.DATABASE_AUTH_TOKEN || undefined;
}

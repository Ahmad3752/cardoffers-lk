import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { NextConfig } from "next";

// The db package finds db/local.db relative to its own file, which doesn't hold once Next bundles it.
// Point it at the file explicitly unless DATABASE_URL is set (Turso in production).
process.env.DATABASE_URL ||= pathToFileURL(resolve(process.cwd(), "../db/local.db")).href;

const config: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@cardoffers/db", "@cardoffers/shared"],
  // libsql has a native binding; load it from node_modules instead of bundling.
  serverExternalPackages: ["@libsql/client", "libsql"],
  images: { unoptimized: true },
};

export default config;

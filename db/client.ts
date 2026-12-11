import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { databaseAuthToken, databaseUrl } from "./url";

export const libsql = createClient({ url: databaseUrl(), authToken: databaseAuthToken() });
export const db = drizzle(libsql, { schema });
export type Db = typeof db;

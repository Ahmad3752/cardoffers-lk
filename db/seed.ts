import { sql } from "drizzle-orm";
import { db, libsql } from "./client";
import { banks } from "./schema";
import { BANKS } from "./seed-banks";

/** Upsert the bank list. Keeps each bank's `enabled` flag as it is in the DB. */
export async function seedBanks(): Promise<number> {
  for (const bank of BANKS) {
    await db
      .insert(banks)
      .values(bank)
      .onConflictDoUpdate({
        target: banks.id,
        set: {
          name: bank.name,
          shortName: bank.shortName,
          websiteUrl: bank.websiteUrl,
          offersUrl: bank.offersUrl,
          sourceType: bank.sourceType,
        },
      });
  }
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(banks);
  return row?.n ?? 0;
}

const n = await seedBanks();
console.log(`seeded banks: ${n} in DB`);
libsql.close();

import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, libsql } from "./client";
import { banks, cards } from "./schema";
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

type CardSeed = typeof cards.$inferInsert;

/** Upsert the cards listed in data/cards.json (the picker's list). Cards removed from the file are left alone. */
export async function seedCards(): Promise<number> {
  const file = new URL("../data/cards.json", import.meta.url);
  const list = JSON.parse(readFileSync(file, "utf8")) as CardSeed[];
  for (const card of list) {
    await db
      .insert(cards)
      .values(card)
      .onConflictDoUpdate({
        target: cards.id,
        set: { bankId: card.bankId, name: card.name, kind: card.kind, network: card.network ?? null, tier: card.tier ?? null },
      });
  }
  return list.length;
}

const n = await seedBanks();
console.log(`seeded banks: ${n} in DB`);
console.log(`seeded cards: ${await seedCards()}`);
libsql.close();

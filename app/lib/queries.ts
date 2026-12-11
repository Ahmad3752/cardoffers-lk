import "server-only";
import { db } from "@cardoffers/db";
import { banks, cards, offerCards, offers, scrapeRuns } from "@cardoffers/db/schema";
import { type Category, CATEGORIES, toIsoDateColombo } from "@cardoffers/shared";
import { and, asc, desc, eq, gte, isNull, like, lte, or, type SQL, sql } from "drizzle-orm";

export type OfferRow = typeof offers.$inferSelect;
export type BankRow = typeof banks.$inferSelect;
export type CardRow = typeof cards.$inferSelect;

export interface Filters {
  q?: string;
  bank?: string;
  category?: Category | "all";
  kind?: "credit" | "debit";
  /** A card id from data/cards.json: only offers that card gets (offers that do not say which cards stay). */
  card?: string;
  /** Only offers usable today (started, and valid on today's weekday). */
  today?: boolean;
}

export function todayColombo(now = new Date()): { date: string; weekday: string } {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Colombo", weekday: "short" })
    .format(now)
    .toLowerCase()
    .slice(0, 3);
  return { date: toIsoDateColombo(now), weekday };
}

/** Never show expired or removed offers. Offers with no end date stay (labelled in the UI). */
function liveConditions(date: string): SQL[] {
  return [isNull(offers.removedAt), or(isNull(offers.validUntil), gte(offers.validUntil, date))!];
}

function filterConditions(f: Filters, date: string, weekday: string, withCategory: boolean): SQL[] {
  const conds = liveConditions(date);
  if (f.bank) conds.push(eq(offers.bankId, f.bank));
  if (withCategory && f.category && f.category !== "all") conds.push(eq(offers.category, f.category));
  // Empty card_kinds means the bank didn't say: treat as every card.
  if (f.kind) conds.push(or(eq(offers.cardKinds, sql`'[]'`), like(offers.cardKinds, `%"${f.kind}"%`))!);
  if (f.card) {
    conds.push(sql`exists (select 1 from ${offerCards} where ${offerCards.offerId} = ${offers.id} and ${offerCards.cardId} = ${f.card})`);
  }
  if (f.today) {
    conds.push(or(isNull(offers.validFrom), lte(offers.validFrom, date))!);
    conds.push(or(eq(offers.days, sql`'"all"'`), like(offers.days, `%"${weekday}"%`))!);
  }
  const q = f.q?.trim().toLowerCase();
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    conds.push(
      or(sql`lower(${offers.merchantName}) like ${pattern}`, sql`lower(${offers.title}) like ${pattern}`)!,
    );
  }
  return conds;
}

export async function findOffers(f: Filters, now = new Date()): Promise<OfferRow[]> {
  const { date, weekday } = todayColombo(now);
  return db
    .select()
    .from(offers)
    .where(and(...filterConditions(f, date, weekday, true)))
    .orderBy(asc(offers.merchantName))
    .limit(10000);
}

/** Live offer counts per category for the current filters (ignoring the category filter itself). */
export async function categoryCounts(f: Filters, now = new Date()): Promise<Map<string, number>> {
  const { date, weekday } = todayColombo(now);
  const rows = await db
    .select({ category: offers.category, n: sql<number>`count(*)` })
    .from(offers)
    .where(and(...filterConditions(f, date, weekday, false)))
    .groupBy(offers.category);
  return new Map(rows.map((r) => [r.category, Number(r.n)]));
}

export async function enabledBanks(): Promise<BankRow[]> {
  return db.select().from(banks).where(eq(banks.enabled, true)).orderBy(asc(banks.shortName));
}

/** Cards of the enabled banks, for the picker. */
export async function pickerCards(): Promise<CardRow[]> {
  return db
    .select({ id: cards.id, bankId: cards.bankId, name: cards.name, kind: cards.kind, network: cards.network, tier: cards.tier })
    .from(cards)
    .innerJoin(banks, eq(banks.id, cards.bankId))
    .where(eq(banks.enabled, true));
}

export async function getBank(id: string): Promise<BankRow | undefined> {
  const [row] = await db.select().from(banks).where(eq(banks.id, id)).limit(1);
  return row;
}

/** A live offer by id; undefined if it is unknown, removed or expired. */
export async function getLiveOffer(id: string, now = new Date()): Promise<OfferRow | undefined> {
  const { date } = todayColombo(now);
  const [row] = await db
    .select()
    .from(offers)
    .where(and(eq(offers.id, id), ...liveConditions(date)))
    .limit(1);
  return row;
}

export async function lastSuccessfulRun(bankId: string): Promise<string | undefined> {
  const [row] = await db
    .select({ finishedAt: scrapeRuns.finishedAt })
    .from(scrapeRuns)
    .where(and(eq(scrapeRuns.bankId, bankId), eq(scrapeRuns.status, "ok")))
    .orderBy(desc(scrapeRuns.id))
    .limit(1);
  return row?.finishedAt ?? undefined;
}

export function isCategory(value: string | undefined): value is Category {
  return !!value && (CATEGORIES as readonly string[]).includes(value);
}

import type { Db } from "@cardoffers/db";
import { cards as cardsTable, offerCards, offers as offersTable, scrapeRuns } from "@cardoffers/db/schema";
import { type CardNetwork, type CardTier, cardMatchesOffer, type Offer } from "@cardoffers/shared";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

export interface SaveResult {
  new: number;
  updated: number;
  unchanged: number;
  removed: number;
}

const CHUNK = 200;

function chunks<T>(items: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function toRow(o: Offer) {
  return {
    ...o,
    terms: o.terms ?? null,
    value: o.value ?? null,
    capLkr: o.capLkr ?? null,
    minSpendLkr: o.minSpendLkr ?? null,
    eligibilityText: o.eligibilityText ?? null,
    appliesTo: o.appliesTo ?? null,
    eligibilityUncertain: o.eligibilityUncertain ?? null,
    city: o.city ?? null,
    location: o.location ?? null,
    validFrom: o.validFrom ?? null,
    validUntil: o.validUntil ?? null,
    imageUrl: o.imageUrl ?? null,
    via: o.via ?? null,
    removedAt: null,
  };
}

/**
 * Save one bank's good run: insert new offers, rewrite changed ones (rawHash differs),
 * bump `lastSeen` on unchanged ones, and mark offers missing from this run as removed.
 */
export async function saveOffers(db: Db, bankId: string, offers: Offer[], today: string): Promise<SaveResult> {
  const existing = await db
    .select({ id: offersTable.id, rawHash: offersTable.rawHash, removedAt: offersTable.removedAt })
    .from(offersTable)
    .where(eq(offersTable.bankId, bankId));
  const byId = new Map(existing.map((e) => [e.id, e]));

  const toInsert: Offer[] = [];
  const toUpdate: Offer[] = [];
  const unchangedIds: string[] = [];
  for (const o of offers) {
    const prev = byId.get(o.id);
    if (!prev) toInsert.push(o);
    else if (prev.rawHash !== o.rawHash || prev.removedAt) toUpdate.push(o);
    else unchangedIds.push(o.id);
  }

  const seenIds = new Set(offers.map((o) => o.id));
  const removedIds = existing.filter((e) => !e.removedAt && !seenIds.has(e.id)).map((e) => e.id);

  await db.transaction(async (tx) => {
    for (const part of chunks(toInsert, 50)) {
      await tx.insert(offersTable).values(part.map(toRow));
    }
    for (const o of toUpdate) {
      const { firstSeen: _keepStoredFirstSeen, ...row } = toRow(o);
      await tx.update(offersTable).set(row).where(eq(offersTable.id, o.id));
    }
    for (const ids of chunks(unchangedIds)) {
      await tx.update(offersTable).set({ lastSeen: today }).where(inArray(offersTable.id, ids));
    }
    for (const ids of chunks(removedIds)) {
      await tx
        .update(offersTable)
        .set({ removedAt: today })
        .where(and(inArray(offersTable.id, ids), isNull(offersTable.removedAt)));
    }
  });

  return { new: toInsert.length, updated: toUpdate.length, unchanged: unchangedIds.length, removed: removedIds.length };
}

/** offersFound of the bank's last `ok` run, for the >60% drop check. */
export async function lastGoodCount(db: Db, bankId: string): Promise<number | undefined> {
  const [row] = await db
    .select({ n: scrapeRuns.offersFound })
    .from(scrapeRuns)
    .where(and(eq(scrapeRuns.bankId, bankId), eq(scrapeRuns.status, "ok")))
    .orderBy(desc(scrapeRuns.id))
    .limit(1);
  return row?.n;
}

export async function recordRun(
  db: Db,
  run: {
    bankId: string;
    startedAt: string;
    status: "ok" | "failed" | "blocked";
    offersFound: number;
    offersSaved: number;
    error?: string;
  },
): Promise<void> {
  await db.insert(scrapeRuns).values({ ...run, finishedAt: sql`CURRENT_TIMESTAMP`, error: run.error ?? null });
}

/**
 * Link each of a bank's live offers to the bank's cards that get it (`offer_cards`), using the offer's kinds / networks / tiers.
 * An offer that does not say which cards stays linked to every card of the bank (never hide an offer wrongly).
 * Replaces the bank's old links. Returns how many links it wrote.
 */
export async function syncOfferCards(db: Db, bankId: string): Promise<number> {
  const bankCards = await db.select().from(cardsTable).where(eq(cardsTable.bankId, bankId));
  const bankOffers = await db
    .select({
      id: offersTable.id,
      cardKinds: offersTable.cardKinds,
      cardNetworks: offersTable.cardNetworks,
      cardTiers: offersTable.cardTiers,
      eligibilityUncertain: offersTable.eligibilityUncertain,
    })
    .from(offersTable)
    .where(and(eq(offersTable.bankId, bankId), isNull(offersTable.removedAt)));

  const links: { offerId: string; cardId: string }[] = [];
  for (const offer of bankOffers) {
    const eligibility = {
      cardKinds: offer.cardKinds as ("credit" | "debit")[],
      cardNetworks: offer.cardNetworks as CardNetwork[],
      cardTiers: offer.cardTiers as CardTier[],
      eligibilityUncertain: offer.eligibilityUncertain ?? false,
    };
    const likeOf = (card: (typeof bankCards)[number]) => ({
      kind: card.kind,
      network: card.network as CardNetwork | null,
      tier: card.tier as CardTier | null,
    });
    let matched = bankCards.filter((card) => cardMatchesOffer(likeOf(card), eligibility));
    // Our card list can be shorter than the bank's (an old "Titanium" card): if a specific offer fits no card at all,
    // keep it for every card of the right kind rather than hide it.
    if (matched.length === 0 && (eligibility.cardNetworks.length > 0 || eligibility.cardTiers.length > 0)) {
      const kindOnly = { ...eligibility, cardNetworks: [], cardTiers: [] };
      matched = bankCards.filter((card) => cardMatchesOffer(likeOf(card), kindOnly));
    }
    for (const card of matched) links.push({ offerId: offer.id, cardId: card.id });
  }

  await db.transaction(async (tx) => {
    const ids = (await tx.select({ id: offersTable.id }).from(offersTable).where(eq(offersTable.bankId, bankId))).map((r) => r.id);
    for (const part of chunks(ids)) await tx.delete(offerCards).where(inArray(offerCards.offerId, part));
    for (const part of chunks(links, 200)) await tx.insert(offerCards).values(part);
  });
  return links.length;
}

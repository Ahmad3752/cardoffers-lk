import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Portability rules (we move to Postgres later): dates are ISO text, money is integer LKR,
// arrays are JSON text, no SQLite-only features (no WITHOUT ROWID, no partial-index tricks).

/** JSON-in-text column, typed. */
const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();

export const banks = sqliteTable("banks", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  websiteUrl: text("website_url").notNull(),
  offersUrl: text("offers_url").notNull(),
  sourceType: text("source_type", { enum: ["json", "html"] }).notNull(),
  /** Whether `npm run scrape` runs this bank. Off until its adapter exists. */
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
});

export const cards = sqliteTable("cards", {
  id: text("id").primaryKey(),
  bankId: text("bank_id")
    .notNull()
    .references(() => banks.id),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["credit", "debit", "prepaid"] }).notNull(),
  network: text("network"),
  tier: text("tier"),
});

export const merchants = sqliteTable(
  "merchants",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    category: text("category").notNull(),
    city: text("city"),
    address: text("address"),
    lat: real("lat"),
    lng: real("lng"),
  },
  (t) => [index("merchants_normalized_name_idx").on(t.normalizedName)],
);

export const offers = sqliteTable(
  "offers",
  {
    id: text("id").primaryKey(),
    bankId: text("bank_id")
      .notNull()
      .references(() => banks.id),
    sourceId: text("source_id").notNull(),
    merchantId: text("merchant_id").references(() => merchants.id),
    merchantName: text("merchant_name").notNull(),
    category: text("category").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    terms: text("terms"),
    offerType: text("offer_type").notNull(),
    value: real("value"),
    capLkr: integer("cap_lkr"),
    minSpendLkr: integer("min_spend_lkr"),
    /** Day[] or "all". */
    days: json<string[] | "all">("days").notNull(),
    cardKinds: json<string[]>("card_kinds").notNull(),
    cardNetworks: json<string[]>("card_networks").notNull(),
    cardTiers: json<string[]>("card_tiers").notNull(),
    eligibilityText: text("eligibility_text"),
    /** all-credit | all-debit | all-cards | specific (see classifyEligibility). */
    appliesTo: text("applies_to"),
    /** True when the bank did not say which cards: the offer stays visible for every card. */
    eligibilityUncertain: integer("eligibility_uncertain", { mode: "boolean" }),
    city: text("city"),
    location: text("location"),
    validFrom: text("valid_from"),
    validUntil: text("valid_until"),
    imageUrl: text("image_url"),
    sourceUrl: text("source_url").notNull(),
    /** Aggregator the offer was read from, when not the bank itself. */
    via: text("via"),
    firstSeen: text("first_seen").notNull(),
    lastSeen: text("last_seen").notNull(),
    rawHash: text("raw_hash").notNull(),
    /** Set when a good run no longer returns this offer. Removed offers are never shown. */
    removedAt: text("removed_at"),
  },
  (t) => [
    index("offers_bank_idx").on(t.bankId),
    index("offers_category_idx").on(t.category),
    index("offers_valid_until_idx").on(t.validUntil),
    index("offers_merchant_name_idx").on(t.merchantName),
  ],
);

export const offerCards = sqliteTable(
  "offer_cards",
  {
    offerId: text("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.offerId, t.cardId] })],
);

export const scrapeRuns = sqliteTable(
  "scrape_runs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bankId: text("bank_id")
      .notNull()
      .references(() => banks.id),
    startedAt: text("started_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    finishedAt: text("finished_at"),
    status: text("status", { enum: ["ok", "failed", "blocked"] }).notNull(),
    offersFound: integer("offers_found").notNull().default(0),
    offersSaved: integer("offers_saved").notNull().default(0),
    error: text("error"),
  },
  (t) => [index("scrape_runs_bank_idx").on(t.bankId, t.startedAt)],
);

export type BankRow = typeof banks.$inferSelect;
export type OfferRow = typeof offers.$inferSelect;
export type NewOfferRow = typeof offers.$inferInsert;
export type ScrapeRunRow = typeof scrapeRuns.$inferSelect;

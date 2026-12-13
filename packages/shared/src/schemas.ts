import { z } from "zod";

/** ISO calendar date, e.g. "2026-12-31". */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

export const CATEGORIES = [
  "dining",
  "hotels",
  "travel",
  "supermarket",
  "fashion",
  "electronics",
  "home",
  "health",
  "leisure",
  "online",
  "fuel",
  "automotive",
  "other",
] as const;
export const Category = z.enum(CATEGORIES);
export type Category = z.infer<typeof Category>;

export const OFFER_TYPES = ["percent", "fixed", "bogo", "installment", "cashback", "other"] as const;
export const OfferType = z.enum(OFFER_TYPES);
export type OfferType = z.infer<typeof OfferType>;

/** Week order; used to sort parsed days. */
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const Day = z.enum(DAYS);
export type Day = z.infer<typeof Day>;

export const CARD_KINDS = ["credit", "debit", "prepaid"] as const;
export const CardKind = z.enum(CARD_KINDS);
export type CardKind = z.infer<typeof CardKind>;

/** Offers only distinguish credit vs. debit. */
export const OfferCardKind = z.enum(["credit", "debit"]);
export type OfferCardKind = z.infer<typeof OfferCardKind>;

export const CARD_NETWORKS = ["visa", "mastercard", "amex", "unionpay", "jcb"] as const;
export const CardNetwork = z.enum(CARD_NETWORKS);
export type CardNetwork = z.infer<typeof CardNetwork>;

export const CARD_TIERS = [
  "classic",
  "gold",
  "titanium",
  "platinum",
  "signature",
  "world",
  "infinite",
  "world-elite",
  "premium",
  "corporate",
] as const;
export const CardTier = z.enum(CARD_TIERS);
export type CardTier = z.infer<typeof CardTier>;

/**
 * Who an offer is for: every credit card, every debit card, every card, or only the cards that match the offer's
 * kinds / networks / tiers ("specific").
 */
export const APPLIES_TO = ["all-credit", "all-debit", "all-cards", "specific"] as const;
export const AppliesTo = z.enum(APPLIES_TO);
export type AppliesTo = z.infer<typeof AppliesTo>;

export const Bank = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  websiteUrl: z.url(),
});
export type Bank = z.infer<typeof Bank>;

export const Card = z.object({
  id: z.string().min(1),
  bankId: z.string().min(1),
  name: z.string().min(1),
  kind: CardKind,
  network: CardNetwork.optional(),
  tier: CardTier.optional(),
});
export type Card = z.infer<typeof Card>;

export const Merchant = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  normalizedName: z.string().min(1),
  category: Category,
  city: z.string().optional(),
  address: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});
export type Merchant = z.infer<typeof Merchant>;

const LkrAmount = z.number().int().nonnegative();

export const Offer = z.object({
  /** Stable id: `${bankId}-${sourceId}`. */
  id: z.string().min(1),
  bankId: z.string().min(1),
  sourceId: z.string().min(1),
  merchantName: z.string().min(1),
  category: Category,
  /** Plain text: HTML already stripped. */
  title: z.string().min(1),
  description: z.string(),
  terms: z.string().optional(),
  offerType: OfferType,
  /** 20 for 20%, 5000 for Rs 5,000 off, 12 for a 12-month installment plan. */
  value: z.number().nonnegative().optional(),
  capLkr: LkrAmount.optional(),
  minSpendLkr: LkrAmount.optional(),
  days: z.union([z.array(Day), z.literal("all")]),
  cardKinds: z.array(OfferCardKind),
  cardNetworks: z.array(CardNetwork),
  cardTiers: z.array(CardTier),
  /** The bank's raw "eligible cards" sentence. */
  eligibilityText: z.string().optional(),
  /** Derived from the three card fields above by `classifyEligibility`. */
  appliesTo: AppliesTo.optional(),
  /** True when the text did not say which cards: the offer stays visible for every card of the bank. */
  eligibilityUncertain: z.boolean().optional(),
  city: z.string().optional(),
  location: z.string().optional(),
  validFrom: IsoDate.optional(),
  validUntil: IsoDate.optional(),
  imageUrl: z.url().optional(),
  sourceUrl: z.url(),
  /** Set when the offer was read from another aggregator, not the bank (e.g. "slcardoffers.com"). */
  via: z.string().optional(),
  firstSeen: IsoDate,
  lastSeen: IsoDate,
  rawHash: z.string().min(1),
});
export type Offer = z.infer<typeof Offer>;

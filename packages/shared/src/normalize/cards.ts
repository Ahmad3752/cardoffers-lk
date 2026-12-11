import type { AppliesTo, CardNetwork, CardTier, OfferCardKind } from "../schemas";

export interface ParsedCards {
  kinds: OfferCardKind[];
  networks: CardNetwork[];
  tiers: CardTier[];
}

const KIND_RULES: [OfferCardKind, RegExp][] = [
  ["credit", /\bcredit\b/],
  ["debit", /\bdebit\b/],
];

const NETWORK_RULES: [CardNetwork, RegExp][] = [
  ["visa", /\bvisa\b(?!\s+(services|application|processing|on arrival))/],
  ["mastercard", /\bmaster\s?cards?\b/],
  ["amex", /\b(amex|american\s+express)\b/],
  ["unionpay", /\bunion\s?pay\b/],
  ["jcb", /\bjcb\b/],
];

const TIER_RULES: [CardTier, RegExp][] = [
  ["classic", /\bclassic\b/],
  ["gold", /\bgold\b/],
  ["titanium", /\btitanium\b/],
  ["platinum", /\bplatinum\b/],
  ["signature", /\bsignature\b/],
  ["infinite", /\binfinite\b/],
  ["world", /\bworld\s+(master\s?cards?|cards?)\b|\b(master\s?card|visa)\s+world\b(?!\s+elite)/],
  ["world-elite", /\bworld\s+elite\b/],
  ["premium", /\bpremium\b/],
  ["corporate", /\b(corporate|business)\s+(credit\s+|debit\s+)?cards?\b|\bcorporate\b/],
];

/**
 * Drop the parts that say which cards are NOT eligible, so "All HNB Credit Cards (except Corporate, Business and Fuel Cards)"
 * does not read as a corporate-card offer.
 */
export function stripExclusions(lower: string): string {
  return lower
    .replace(/\(\s*(?:except|excluding|excl\.?|other than|not valid (?:for|on))[^)]*\)/g, " ")
    .replace(/\b(?:except|excluding|excl\.?|other than|not valid (?:for|on)|not applicable (?:for|to))\b[^.;\n]*/g, " ")
    .replace(/[^.;\n]{0,60}\b(?:are\s+)?(?:excluded|not eligible)\b/g, " ");
}

function pick<T>(text: string, rules: [T, RegExp][]): T[] {
  return rules.filter(([, re]) => re.test(text)).map(([value]) => value);
}

/**
 * Card eligibility from a sentence like "Sampath Visa Infinite & Platinum Mastercard credit cards".
 * Empty arrays mean "not stated" (treat as all cards of that bank).
 */
export function parseCards(text: string | null | undefined): ParsedCards {
  if (!text) return { kinds: [], networks: [], tiers: [] };
  const t = stripExclusions(text.toLowerCase());
  return {
    kinds: pick(t, KIND_RULES),
    networks: pick(t, NETWORK_RULES),
    tiers: pick(t, TIER_RULES),
  };
}

/** The order cards are listed in, lowest first. A tier not in the list sorts after these. */
export const TIER_ORDER: CardTier[] = ["classic", "gold", "titanium", "platinum", "signature", "world", "infinite", "world-elite", "premium", "corporate"];

export interface EligibilityFields {
  cardKinds: OfferCardKind[];
  cardNetworks: CardNetwork[];
  cardTiers: CardTier[];
}

/**
 * What an offer's parsed card fields mean:
 * - tiers or networks named        -> "specific" (only matching cards)
 * - credit only / debit only       -> "all-credit" / "all-debit"
 * - both kinds named               -> "all-cards"
 * - nothing named                  -> "all-cards", but uncertain: the bank did not say, so the offer stays visible for every card.
 */
export function classifyEligibility(o: EligibilityFields): { appliesTo: AppliesTo; eligibilityUncertain: boolean } {
  if (o.cardTiers.length > 0 || o.cardNetworks.length > 0) {
    // A specific list with no kind named can still fit both kinds of card.
    return { appliesTo: "specific", eligibilityUncertain: false };
  }
  const credit = o.cardKinds.includes("credit");
  const debit = o.cardKinds.includes("debit");
  if (credit && !debit) return { appliesTo: "all-credit", eligibilityUncertain: false };
  if (debit && !credit) return { appliesTo: "all-debit", eligibilityUncertain: false };
  return { appliesTo: "all-cards", eligibilityUncertain: !credit && !debit };
}

export interface CardLike {
  kind: "credit" | "debit" | "prepaid";
  network?: CardNetwork | null;
  tier?: CardTier | null;
}

/**
 * Does this card get the offer? Only call it for cards of the offer's own bank.
 * An offer that does not say which cards (uncertain) is kept for every card, so no offer is hidden wrongly.
 */
export function cardMatchesOffer(card: CardLike, offer: EligibilityFields & { eligibilityUncertain?: boolean }): boolean {
  if (offer.cardKinds.length > 0) {
    const kind = card.kind === "prepaid" ? undefined : card.kind;
    if (!kind || !offer.cardKinds.includes(kind)) return false;
  }
  if (offer.cardNetworks.length > 0 && !(card.network && offer.cardNetworks.includes(card.network))) return false;
  if (offer.cardTiers.length > 0 && !(card.tier && offer.cardTiers.includes(card.tier))) return false;
  return true;
}

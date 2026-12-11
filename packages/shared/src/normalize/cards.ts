import type { CardNetwork, CardTier, OfferCardKind } from "../schemas";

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
  ["platinum", /\bplatinum\b/],
  ["signature", /\bsignature\b/],
  ["infinite", /\binfinite\b/],
  ["world", /\bworld(\s+elite)?\s+(master\s?cards?|cards?)\b|\b(master\s?card|visa)\s+world\b|\bworld\s+elite\b/],
  ["premium", /\bpremium\b/],
  ["corporate", /\b(corporate|business)\s+(credit\s+|debit\s+)?cards?\b|\bcorporate\b/],
];

function pick<T>(text: string, rules: [T, RegExp][]): T[] {
  return rules.filter(([, re]) => re.test(text)).map(([value]) => value);
}

/**
 * Card eligibility from a sentence like "Sampath Visa Infinite & Platinum Mastercard credit cards".
 * Empty arrays mean "not stated" (treat as all cards of that bank).
 */
export function parseCards(text: string | null | undefined): ParsedCards {
  if (!text) return { kinds: [], networks: [], tiers: [] };
  const t = text.toLowerCase();
  return {
    kinds: pick(t, KIND_RULES),
    networks: pick(t, NETWORK_RULES),
    tiers: pick(t, TIER_RULES),
  };
}

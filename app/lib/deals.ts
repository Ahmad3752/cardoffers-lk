import type { Category } from "@cardoffers/shared";

/** The fields the UI needs; matches the offers table row. */
export interface Deal {
  id: string;
  bankId: string;
  merchantName: string;
  category: string;
  title: string;
  offerType: string;
  value: number | null;
  capLkr: number | null;
  minSpendLkr: number | null;
  days: string[] | "all";
  cardKinds: string[];
  cardNetworks: string[];
  cardTiers: string[];
  validFrom: string | null;
  validUntil: string | null;
  imageUrl: string | null;
  sourceUrl: string;
}

export interface MerchantGroup {
  key: string;
  name: string;
  best: Deal;
  others: Deal[];
}

/** "Taj Samudra (Pvt) Ltd." and "TAJ SAMUDRA" group together. */
export function merchantKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\((pvt|private)\)|\b(pvt|private|ltd|limited|plc)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Rough "how good is this deal" for sorting: bigger discounts first, installment plans last. */
export function dealScore(d: Pick<Deal, "offerType" | "value">): number {
  const v = d.value ?? 0;
  switch (d.offerType) {
    case "percent":
    case "cashback":
      return v;
    case "bogo":
      return 50;
    case "fixed":
      return Math.min(40, v / 250);
    case "installment":
      return 1;
    default:
      return 0;
  }
}

/** One group per merchant, best deal first; groups sorted by their best deal. */
export function groupByMerchant(deals: Deal[]): MerchantGroup[] {
  const groups = new Map<string, Deal[]>();
  for (const d of deals) {
    const key = merchantKey(d.merchantName) || d.id;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => dealScore(b) - dealScore(a) || a.bankId.localeCompare(b.bankId));
      return { key, name: sorted[0]!.merchantName, best: sorted[0]!, others: sorted.slice(1) };
    })
    .sort((a, b) => dealScore(b.best) - dealScore(a.best) || a.name.localeCompare(b.name));
}

const LKR = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });

export function formatLkr(n: number): string {
  return `Rs ${LKR.format(n)}`;
}

/** True when the bank's headline says "up to 70%": the figure is a maximum, not what everyone gets. */
export function isUpTo(title: string): boolean {
  return /\bup\s?to\s*\d+(?:\.\d+)?\s*%/i.test(title);
}

/** The big figure and the words under it. */
export function headline(d: Pick<Deal, "offerType" | "value">): { figure: string; unit: string } {
  const v = d.value ?? undefined;
  switch (d.offerType) {
    case "percent":
      return v ? { figure: `${v}%`, unit: "off" } : { figure: "Deal", unit: "" };
    case "cashback":
      return v ? { figure: `${v}%`, unit: "cashback" } : { figure: "Cash", unit: "back" };
    case "fixed":
      return v ? { figure: LKR.format(v), unit: "rupees off" } : { figure: "Deal", unit: "" };
    case "bogo":
      return { figure: "1+1", unit: "free" };
    case "installment":
      return { figure: "0%", unit: v ? `${v} months` : "installments" };
    default:
      return { figure: "Deal", unit: "" };
  }
}

/** The short green tag on a list row: "30% OFF", "Up to 70% OFF", "Rs 5,000 OFF", "0% for 12 mo". */
export function tagText(d: Pick<Deal, "offerType" | "value" | "title">): string {
  const v = d.value ?? undefined;
  switch (d.offerType) {
    case "percent":
      return v ? `${isUpTo(d.title) ? "Up to " : ""}${v}% OFF` : "DEAL";
    case "cashback":
      return v ? `${v}% CASHBACK` : "CASHBACK";
    case "fixed":
      return v ? `${formatLkr(v)} OFF` : "DEAL";
    case "bogo":
      return "1+1 FREE";
    case "installment":
      return v ? `0% for ${v} mo` : "0% PLAN";
    default:
      return "DEAL";
  }
}

export type SortKey = "best" | "ending" | "name";

export const SORT_LABELS: Record<SortKey, string> = { best: "Best deal", ending: "Ending soon", name: "Name A–Z" };

/** Groups arrive best-deal first (groupByMerchant). Ending soon: the group's earliest end date; no end date last. */
export function sortGroups(groups: MerchantGroup[], sort: SortKey): MerchantGroup[] {
  if (sort === "name") return [...groups].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  if (sort === "ending") {
    const end = (g: MerchantGroup) =>
      [g.best, ...g.others].map((d) => d.validUntil).filter((d): d is string => !!d).sort()[0] ?? "9999-12-31";
    return [...groups].sort((a, b) => end(a).localeCompare(end(b)) || dealScore(b.best) - dealScore(a.best));
  }
  return groups;
}

const DAY_NAMES: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export function formatDays(days: string[] | "all"): string | undefined {
  if (days === "all") return undefined;
  if (days.length === 2 && days.includes("sat") && days.includes("sun")) return "Weekends only";
  if (days.length === 5 && !days.includes("sat") && !days.includes("sun")) return "Weekdays only";
  return `${days.map((d) => DAY_NAMES[d] ?? d).join(", ")} only`;
}

export function formatCards(d: Pick<Deal, "cardKinds" | "cardNetworks" | "cardTiers"> & { eligibilityUncertain?: boolean | null }): string {
  // The bank did not say which cards get it: say so instead of implying "all cards".
  if (d.eligibilityUncertain) return "Cards not stated by the bank";
  const cap = (s: string) => (s === "amex" ? "Amex" : s === "unionpay" ? "UnionPay" : s === "jcb" ? "JCB" : s[0]!.toUpperCase() + s.slice(1));
  const kinds = d.cardKinds.length === 2 || d.cardKinds.length === 0 ? "Credit & debit" : cap(d.cardKinds[0]!);
  const extra = [...d.cardNetworks, ...d.cardTiers].map(cap).join(" ");
  return extra ? `${kinds} cards, ${extra}` : `${kinds} cards`;
}

const MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTH_YEAR = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function formatDate(iso: string, withYear = false): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return (withYear ? MONTH_YEAR : MONTH).format(d);
}

/** "Ends today", "Ends in 3 days", "Until 31 Dec", or the no-end-date label. */
export function formatExpiry(validUntil: string | null, today: string): { text: string; soon: boolean } {
  if (!validUntil) return { text: "No end date stated", soon: false };
  const days = Math.round((Date.parse(validUntil) - Date.parse(today)) / 86_400_000);
  if (days <= 0) return { text: "Ends today", soon: true };
  if (days === 1) return { text: "Ends tomorrow", soon: true };
  if (days <= 6) return { text: `Ends in ${days} days`, soon: true };
  const sameYear = validUntil.slice(0, 4) === today.slice(0, 4);
  return { text: `Until ${formatDate(validUntil, !sameYear)}`, soon: false };
}

export const CATEGORY_LABELS: Record<Category, string> = {
  dining: "Dining",
  hotels: "Hotels",
  travel: "Travel",
  supermarket: "Supermarkets",
  fashion: "Fashion & jewellery",
  electronics: "Electronics",
  home: "Home",
  health: "Health",
  leisure: "Leisure",
  online: "Online",
  fuel: "Fuel",
  automotive: "Vehicles",
  other: "Other",
};

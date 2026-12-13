import {
  type Category,
  parseCapLkr,
  parseCards,
  parseCategory,
  parseDays,
  parseMinSpend,
  parseOfferType,
  parseValidity,
  stripHtml,
  toIsoDateColombo,
} from "@cardoffers/shared";
import { z } from "zod";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Sampath: the site's own JSON API. It answers `{"data":[],"total":N}` unless the request
// carries the two headers the site's front end sends, `locale: en` and `platform: web`
// (found 13 Dec 2026 by watching the page's calls in Chrome). With them, one call without
// paging returns every live offer. No cookies or tokens are involved.
const BASE = "https://www.sampath.lk";
const API_URL = `${BASE}/api/card-promotions`;
export const API_HEADERS = { locale: "en", platform: "web", accept: "application/json, text/plain, */*" };

/** Sampath category -> ours. Network/programme tabs ("VISA_Offers", "Other") use the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  hotels: "hotels",
  dining: "dining",
  online: "online",
  fashion: "fashion",
  super_markets: "supermarket",
  health_and_insurance: "health",
  electronics_and_furniture: "electronics",
  travel_and_leisure: "travel",
};

export const SampathRaw = z.object({
  id: z.number(),
  company_name: z.string(),
  category: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  short_description: z.string().nullable().optional(),
  short_discount: z.string().nullable().optional(),
  promotion_details: z.string().nullable().optional(),
  terms_and_conditions: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  display_on: z.union([z.string(), z.number()]).nullable().optional(),
  expire_on: z.union([z.string(), z.number()]).nullable().optional(),
  cards_new: z.array(z.object({ title: z.string(), description: z.string().nullable().optional() })).nullable().optional(),
});
export type SampathRaw = z.infer<typeof SampathRaw>;

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const res = await ctx.http.getJson<{ data?: unknown[] }>(API_URL, { headers: API_HEADERS });
  const data = res.data ?? [];
  ctx.log(`${data.length} offers from the API`);
  if (data.length === 0) throw new Error("card-promotions returned no offers (headers no longer enough?)");
  return ctx.sample ? data.slice(0, ctx.sample * 15) : data;
}

/** Epoch milliseconds (as text or number) -> Colombo date. */
export function epochToDate(v: string | number | null | undefined): string | undefined {
  const ms = Number(v);
  return Number.isFinite(ms) && ms > 0 ? toIsoDateColombo(new Date(ms)) : undefined;
}

/** The labelled facts ("Partner", "Location", "Promotion Period", ...), keyed in lower case. */
export function facts(raw: SampathRaw): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of raw.cards_new ?? []) {
    const key = f.title.trim().toLowerCase().replace("loacation", "location");
    const value = stripHtml(f.description);
    if (value && !out[key]) out[key] = value;
  }
  return out;
}

function toOffer(raw: SampathRaw, today: string, tabs: string[]): OfferDraft {
  const f = facts(raw);
  const merchantName = stripHtml(raw.company_name) || "Sampath offer";
  const headline = stripHtml(raw.short_discount);
  const description = stripHtml(raw.description);
  const details = stripHtml(raw.promotion_details);
  const terms = stripHtml(raw.terms_and_conditions);
  const eligible = f["eligible card categories"] ?? stripHtml(raw.short_description);
  const text = `${headline}\n${description}\n${details}`;
  const cards = parseCards(`${eligible} ${description}`);
  const fromHeadline = parseOfferType(headline);
  const { offerType, value } = fromHeadline.offerType !== "other" ? fromHeadline : parseOfferType(description);
  const period = f["promotion period"] ?? f["promotional period"] ?? f["stay period"] ?? f["booking period"];
  const fallback = parseValidity(period, today);
  // Posted under more than two tabs = a general offer: the first tab says nothing about it.
  const catKey = tabs.length > 2 ? "" : (raw.category ?? "").toLowerCase();
  // A card-wide instalment plan is not a shop; its terms ("excluding fuel") would mislead the text match.
  const category = CATEGORY_MAP[catKey] ?? (offerType === "installment" ? "other" : parseCategory(`${merchantName} ${text}`));
  const location = f.location ?? (stripHtml(raw.city) || undefined);

  return {
    id: `sampath-${raw.id}`,
    bankId: "sampath",
    sourceId: String(raw.id),
    merchantName,
    category,
    title: headline ? `${headline}: ${merchantName}` : merchantName,
    description: [description, details, period ? `Promotion period: ${period}` : ""].filter(Boolean).join("\n"),
    terms: terms || undefined,
    offerType,
    value,
    capLkr: offerType === "installment" ? undefined : parseCapLkr(`${description}\n${details}`),
    minSpendLkr: parseMinSpend(`${description}\n${details}`),
    days: parseDays(`${period ?? ""} ${description}`),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    eligibilityText: eligible || undefined,
    city: stripHtml(raw.city) || undefined,
    location,
    validFrom: epochToDate(raw.display_on) ?? fallback.validFrom,
    validUntil: epochToDate(raw.expire_on) ?? fallback.validUntil,
    imageUrl: raw.image_url || undefined,
    // There is no page per offer; the offers page opens on the offer's category tab.
    sourceUrl: `${BASE}/sampath-cards/credit-card-offer${raw.category ? `?firstTab=${encodeURIComponent(raw.category)}` : ""}`,
  };
}

/**
 * Sampath posts one offer once per category tab (the same plan 13 times, ids differ). Keep one
 * record per name + description + end, the lowest id so the offer id stays stable, plus its tabs.
 */
export function dedupe(raws: SampathRaw[]): { raw: SampathRaw; tabs: string[] }[] {
  const groups = new Map<string, { raw: SampathRaw; tabs: string[] }>();
  for (const r of raws) {
    const key = [r.company_name.trim(), r.description ?? "", String(r.expire_on ?? "")].join("|");
    const g = groups.get(key);
    if (!g) groups.set(key, { raw: r, tabs: [r.category ?? ""] });
    else {
      g.tabs.push(r.category ?? "");
      if (r.id < g.raw.id) g.raw = r;
    }
  }
  return [...groups.values()];
}

export const sampath: BankAdapter = {
  bankId: "sampath",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return dedupe(raw.map((r) => SampathRaw.parse(r))).map(({ raw: r, tabs }) => toOffer(r, today, tabs));
  },
};

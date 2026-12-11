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
import * as cheerio from "cheerio";
import { z } from "zod";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Nations Trust Bank (Laravel): `/promotions` renders every offer as a card (filtered in the browser, not by the server).
// Each card links to a detail page with the eligible cards, minimum bill, maximum saving and terms, but the bank answers 403
// after a burst of detail requests (about 100), so for now we read the list cards only.
// TODO: read the detail pages slowly (one at a time, 2 s apart) to get eligible cards, minimum bill and caps.
const BASE = "https://www.nationstrust.com";
const LIST_URL = `${BASE}/promotions`;
/** The bank's own terms page sits in the same list; it is not an offer. */
const NOT_OFFERS = /\/promotions\/general-terms/;

const CATEGORY_MAP: Record<string, Category | undefined> = {
  supermarket: "supermarket",
  dining: "dining",
  clothing: "fashion",
  jewellery: "fashion",
  automobile: "automotive",
  travel: "travel",
  hotels: "hotels",
  "health & wellness": "health",
  health: "health",
  electronics: "electronics",
  home: "home",
  online: "online",
  fuel: "fuel",
};

export const NtbRaw = z.object({
  url: z.url(),
  merchant: z.string(),
  headline: z.string(),
  tag: z.string().optional(),
  validText: z.string().optional(),
  image: z.string().optional(),
});
export type NtbRaw = z.infer<typeof NtbRaw>;

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;

export function listFromHtml(html: string): NtbRaw[] {
  const $ = cheerio.load(html);
  const out = new Map<string, NtbRaw>();
  $(".promo-box").each((_, el) => {
    const box = $(el);
    const url = box.find(".promo-footer a").first().attr("href");
    const merchant = clean(box.find(".info h6").first().text());
    const headline = clean(box.find(".info h5").first().text());
    if (!url || !merchant || !headline || NOT_OFFERS.test(url) || out.has(url)) return;
    out.set(url, {
      url,
      merchant,
      headline,
      tag: clean(box.find(".tag").first().text()),
      validText: clean(box.find(".promo-footer small").first().text()),
      image: box.find(".promo-image img").first().attr("src") || undefined,
    });
  });
  return [...out.values()];
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const list = listFromHtml(await ctx.http.getText(LIST_URL));
  ctx.log(`list: ${list.length} offers`);
  return ctx.sample ? list.slice(0, ctx.sample) : list;
}

function toOffer(raw: NtbRaw, today: string): OfferDraft {
  const merchantName = stripHtml(raw.merchant);
  const headline = stripHtml(raw.headline);
  const cards = parseCards(headline);
  const { offerType, value } = parseOfferType(headline);
  const tag = (raw.tag ?? "").toLowerCase();
  const fromText = parseCategory(`${merchantName} ${headline}`);
  const validity = parseValidity(raw.validText, today);
  const slug = new URL(raw.url).pathname.split("/").filter(Boolean).pop()!;

  return {
    id: `ntb-${slug}`,
    bankId: "ntb",
    sourceId: slug,
    merchantName,
    category: CATEGORY_MAP[tag] ?? (offerType === "installment" ? "other" : fromText),
    title: headline,
    description: headline,
    offerType,
    value,
    capLkr: offerType === "installment" ? undefined : parseCapLkr(headline),
    minSpendLkr: parseMinSpend(headline),
    days: parseDays(`${headline} ${raw.validText ?? ""}`),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.image,
    sourceUrl: raw.url,
  };
}

export const ntb: BankAdapter = {
  bankId: "ntb",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(NtbRaw.parse(r), today));
  },
};

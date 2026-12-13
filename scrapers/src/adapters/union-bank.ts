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
import { withBrowser } from "../lib/browser";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Union Bank: the site sits behind an Imperva (Incapsula) JavaScript challenge, which also
// guards its WordPress JSON, so pages are loaded in a real Chrome (escalation step 2 in
// CLAUDE.md). Offers are listed on /offer-category/<slug>/ pages (paged); each offer has its
// own page with the key points (discount, cards, cap, dates) and the terms.
const BASE = "https://www.unionb.com";
const START_URL = `${BASE}/credit-cards-offers/`;

/** Category slug -> our category, most specific first. Slugs not listed use the offer text. */
const CATEGORY_MAP: [string, Category][] = [
  ["dining", "dining"],
  ["supermarkets", "supermarket"],
  ["household-electronics", "electronics"],
  ["health-wellness", "health"],
  ["autocare", "automotive"],
  ["travel", "travel"],
  ["e-commerce", "online"],
  ["leisure", "leisure"],
  ["jewellery-watches", "fashion"],
  ["shopping", "fashion"],
];

export const UnionRaw = z.object({
  url: z.string(),
  name: z.string(),
  badge: z.string().optional(),
  dateText: z.string().optional(),
  image: z.string().optional(),
  categories: z.array(z.string()),
  detail: z
    .object({
      points: z.array(z.string()),
      terms: z.string().optional(),
    })
    .nullable()
    .optional(),
});
export type UnionRaw = z.infer<typeof UnionRaw>;

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;

/** Category page links found on the offers page. */
export function categoryUrls(html: string): string[] {
  const $ = cheerio.load(html);
  const urls = $('a[href*="/offer-category/"]')
    .map((_, a) => $(a).attr("href")?.trim())
    .get()
    .filter((u): u is string => !!u && /\/offer-category\/[^/]+\/?$/.test(u))
    .map((u) => new URL(u, BASE).href);
  return [...new Set(urls)];
}

/** Offer cards on a category page, plus the next page link if any. */
export function cardsFromHtml(html: string): { cards: Omit<UnionRaw, "categories" | "detail">[]; next?: string } {
  const $ = cheerio.load(html);
  const cards = $(".single-offer")
    .map((_, el) => {
      const card = $(el);
      const url = card.find("a.offer-btn-wrap").attr("href")?.trim();
      const name = clean(card.find(".offer-content h3").first().text());
      if (!url || !name || !/\/offer\//.test(url)) return undefined;
      return {
        url: new URL(url, BASE).href,
        name,
        badge: clean(card.find(".offer-val").first().text()),
        dateText: clean(card.find(".offer-content p").first().text()),
        image: card.find(".merchant-logo-wrap img").attr("src")?.trim(),
      };
    })
    .get()
    .filter(Boolean);
  const next = $("a.next.page-numbers, a.next").first().attr("href")?.trim();
  return { cards, next: next ? new URL(next, BASE).href : undefined };
}

/** The offer page: key points and the terms list. */
export function detailFromHtml(html: string): NonNullable<UnionRaw["detail"]> {
  const $ = cheerio.load(html);
  const points = $(".single-offer-description li, .single-offer-description p")
    .map((_, li) => clean($(li).text()))
    .get()
    .filter(Boolean)
    .map((t) => t.replace(/^●\s*/, ""));
  const terms = $(".termsnconditions li")
    .map((_, li) => clean($(li).text()))
    .get()
    .filter(Boolean)
    .join("\n");
  return { points, terms: terms || undefined };
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  return withBrowser(
    async (getHtml) => {
      const cats = categoryUrls(await getHtml(START_URL));
      ctx.log(`${cats.length} category pages`);
      if (cats.length === 0) throw new Error("no offer-category links on the offers page");
      const byUrl = new Map<string, UnionRaw>();
      for (const catUrl of cats) {
        const slug = /offer-category\/([^/]+)/.exec(catUrl)![1]!;
        let url: string | undefined = catUrl;
        for (let page = 1; url && page <= 10; page++) {
          const { cards, next } = cardsFromHtml(await getHtml(url));
          for (const c of cards) {
            const seen = byUrl.get(c.url);
            if (seen) seen.categories.push(slug);
            else byUrl.set(c.url, { ...c, categories: [slug], detail: null });
          }
          url = next && next !== url ? next : undefined;
        }
      }
      let list = [...byUrl.values()];
      ctx.log(`${list.length} offers over ${cats.length} categories; fetching offer pages`);
      if (ctx.sample) list = list.slice(0, ctx.sample * 10);
      for (const item of list) {
        try {
          item.detail = detailFromHtml(await getHtml(item.url));
        } catch (e) {
          ctx.log(`detail failed for ${item.url}: ${(e as Error).message}`); // the card has name, value, dates
        }
      }
      return list;
    },
    { waitUntil: "domcontentloaded", settleMs: 1000, gapMs: 1500 },
  );
}

function toOffer(raw: UnionRaw, today: string): OfferDraft {
  const points = (raw.detail?.points ?? []).map((p) => stripHtml(p));
  const terms = stripHtml(raw.detail?.terms);
  const head = [raw.badge ?? "", ...points].join("\n");
  const text = `${raw.name}\n${head}\n${terms}`;
  const cards = parseCards(`${raw.badge ?? ""} ${points.join(" ")}`);
  const fromBadge = parseOfferType(raw.badge ?? "");
  const { offerType, value } = fromBadge.offerType !== "other" ? fromBadge : parseOfferType(head);
  const validLine = points.find((p) => /\bvalid\b.*\d{1,2}(st|nd|rd|th)?\b/i.test(p) && /\b(20\d\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(p));
  const validity = parseValidity(raw.dateText ?? validLine, today);
  const id = raw.url.replace(/\/+$/, "").split("/").pop()!;
  const name = stripHtml(raw.name);
  const fromText = parseCategory(`${name} ${text}`);
  let mapped = CATEGORY_MAP.find(([slug]) => raw.categories.includes(slug))?.[1];
  // Union files resort stays under "leisure"; ours are hotels.
  if (mapped === "leisure" && /\b(resort|hotel|villas?|bungalow|lodge|glamping)\b/i.test(name)) mapped = "hotels";

  return {
    id: `union-bank-${id}`,
    bankId: "union-bank",
    sourceId: id,
    merchantName: name,
    category: mapped ?? fromText,
    title: raw.badge ? `${raw.badge}: ${name}` : name,
    description: points.length ? points.join("\n") : [raw.badge, raw.dateText].filter(Boolean).join("\n") || name,
    terms: terms || undefined,
    offerType,
    value,
    capLkr: offerType === "installment" ? undefined : parseCapLkr(points.join("\n")),
    minSpendLkr: parseMinSpend(points.join("\n")),
    days: parseDays(`${raw.dateText ?? ""} ${validLine ?? ""}`),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.image,
    sourceUrl: raw.url,
  };
}

export const unionBank: BankAdapter = {
  bankId: "union-bank",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(UnionRaw.parse(r), today));
  },
};

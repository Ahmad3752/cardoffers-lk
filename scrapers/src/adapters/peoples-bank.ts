import {
  type Category,
  parseCapLkr,
  parseCards,
  parseCategory,
  parseDate,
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
import { BROWSER_HEADERS } from "../lib/http";

// People's Bank is WordPress, but its REST API answers 403, so we read the public category pages.
// Each category page lists every offer of that category (credit and debit) as `article.offer-card`.
const BASE = "https://www.peoplesbank.lk";
const OFFERS_INDEX = `${BASE}/special-offers/`;
const PLACEHOLDER_IMAGE = /PB_LOGO_Pride/; // the bank's generic logo, shown when an offer has no picture

/**
 * People's Bank category slug -> our category. Network pages (visa, mastercard) say nothing about the shop.
 * "broad" slugs mix several kinds of shop (leisure holds hotels, spas and cinemas): read the text first.
 */
const BROAD: Record<string, Category> = { leisure: "leisure", entertainment: "leisure", wellness: "health" };
const CATEGORY_MAP: Record<string, Category | undefined> = {
  "auto-mobile": "automotive",
  clothing: "fashion",
  entertainment: "leisure",
  "home-care-electronics": "electronics",
  jewellers: "fashion",
  leisure: "leisure",
  "online-stores": "online",
  restaurants: "dining",
  "shoes-leather": "fashion",
  supermarkets: "supermarket",
  travel: "travel",
  wellness: "health",
};
const NETWORK_PAGES = ["visa", "mastercard"];

export const PeoplesRaw = z.object({
  categorySlug: z.string(),
  permalink: z.url(),
  title: z.string(),
  merchant: z.string(),
  description: z.string(),
  badge: z.string().optional(),
  location: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  validText: z.string().optional(),
  image: z.string().optional(),
});
export type PeoplesRaw = z.infer<typeof PeoplesRaw>;

/** Offer cards of one category page. */
export function cardsFromHtml(html: string, categorySlug: string): PeoplesRaw[] {
  const $ = cheerio.load(html);
  const out: PeoplesRaw[] = [];
  $("article.offer-card").each((_, el) => {
    const card = $(el);
    const share = card.find(".share-btn").first();
    const permalink = share.attr("data-permalink");
    const title = share.attr("data-title");
    if (!permalink || !title) return;
    out.push({
      categorySlug,
      permalink,
      title,
      merchant: card.find(".promo-short").first().text().trim(),
      description: share.attr("data-description") ?? "",
      badge: card.find(".discount-badge").first().text().trim() || undefined,
      location: share.attr("data-location")?.trim() || undefined,
      start: share.attr("data-start-display") || undefined,
      end: share.attr("data-end-display") || undefined,
      validText: card.find(".valid-date").first().text().replace(/\s+/g, " ").trim() || undefined,
      image: card.find(".offer-image img").first().attr("src") || undefined,
    });
  });
  return out;
}

export function categorySlugs(indexHtml: string): string[] {
  const slugs = new Set<string>();
  for (const m of indexHtml.matchAll(/\/promotion-category\/([a-z0-9-]+)\//g)) slugs.add(m[1]!);
  // Real categories first, network pages last, so an offer keeps its shop category when listed twice.
  return [...slugs].sort((a, b) => Number(NETWORK_PAGES.includes(a)) - Number(NETWORK_PAGES.includes(b)));
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  // The index page links most categories; category pages link a few more (entertainment, wellness, mastercard).
  // Their firewall (BigIP) answers our own User-Agent with 403 since 14 Dec 2026, from GitHub's
  // runners; a normal browser's headers get the page (escalation step 1, see docs/SOURCES.md).
  const get = (url: string) => ctx.http.getText(url, { headers: BROWSER_HEADERS });
  const queue = categorySlugs(await get(OFFERS_INDEX));
  const done = new Set<string>();
  const byLink = new Map<string, PeoplesRaw>();
  while (queue.length > 0) {
    const slug = queue.shift()!;
    if (done.has(slug)) continue;
    done.add(slug);
    const html = await get(`${BASE}/promotion-category/${slug}/`);
    const cards = cardsFromHtml(html, slug);
    ctx.log(`${slug}: ${cards.length} offers`);
    for (const card of cards) if (!byLink.has(card.permalink)) byLink.set(card.permalink, card);
    for (const found of categorySlugs(html)) if (!done.has(found) && !queue.includes(found)) queue.push(found);
    queue.sort((x, y) => Number(NETWORK_PAGES.includes(x)) - Number(NETWORK_PAGES.includes(y)));
  }
  const all = [...byLink.values()];
  return ctx.sample ? all.slice(0, ctx.sample) : all;
}

/** "Adiyaa – 30% Off – Credit" -> { title: "Adiyaa – 30% Off", kind: "credit" } */
export function splitTitle(raw: string): { title: string; kind?: "credit" | "debit" } {
  const text = stripHtml(raw);
  const m = /\s[–-]\s*(credit|debit)\s*$/i.exec(text);
  if (!m) return { title: text };
  return { title: text.slice(0, m.index).trim(), kind: m[1]!.toLowerCase() as "credit" | "debit" };
}

/** "Crystal Jade – 10% Off – Debit" -> "Crystal Jade": some cards repeat the whole headline as the merchant. */
export function cleanMerchant(text: string): string {
  return stripHtml(text).replace(/\s[–-]\s*\d+(\.\d+)?%.*$/i, "").replace(/\s[–-]\s*(credit|debit)\s*$/i, "").trim();
}

function toOffer(raw: PeoplesRaw, today: string): OfferDraft {
  const { title, kind } = splitTitle(raw.title);
  const merchantName = cleanMerchant(raw.merchant) || title.split(/\s[–-]\s/)[0]!.trim();
  const note = stripHtml(raw.description);
  // Many offers run on a few named days: "(23rd, 26th & 27th December 2026)". We keep that text and end on the last day.
  const days = raw.end ? undefined : raw.validText?.replace(/^\(|\)$/g, "").trim();
  const description = [note, days ? `Valid on ${days}` : ""].filter(Boolean).join("\n");
  const cards = parseCards(description);
  const kinds = new Set(cards.kinds);
  if (kind) kinds.add(kind);

  const text = `${title}\n${description}`;
  const { offerType, value } = parseOfferType(text);
  const slug = new URL(raw.permalink).pathname.split("/").filter(Boolean).pop()!;
  const broad = BROAD[raw.categorySlug];
  const fromText = parseCategory(`${merchantName} ${text}`);
  const mapped = broad ? (fromText === "other" ? broad : fromText) : CATEGORY_MAP[raw.categorySlug];

  return {
    id: `peoples-bank-${slug}`,
    bankId: "peoples-bank",
    sourceId: slug,
    merchantName,
    category: mapped ?? fromText,
    title,
    description: description || title,
    offerType,
    value,
    // "Maximum bill value Rs.50,000" limits the bill, not the discount: only read caps that say so.
    capLkr: /\b(maximum|max\.?)\s+(discount|saving|cashback)/i.test(text) ? parseCapLkr(text) : undefined,
    minSpendLkr: parseMinSpend(text),
    days: parseDays(description),
    cardKinds: [...kinds],
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    location: raw.location,
    validFrom: parseDate(raw.start),
    validUntil: parseDate(raw.end) ?? parseValidity(days, today).validUntil,
    imageUrl: raw.image && !PLACEHOLDER_IMAGE.test(raw.image) ? raw.image : undefined,
    sourceUrl: raw.permalink,
  };
}

export const peoplesBank: BankAdapter = {
  bankId: "peoples-bank",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(PeoplesRaw.parse(r), today));
  },
};

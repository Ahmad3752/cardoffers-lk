import {
  type Category,
  parseCapLkr,
  parseCards,
  parseCategory,
  parseDate,
  parseDays,
  parseMinSpend,
  parseOfferType,
  stripHtml,
} from "@cardoffers/shared";
import * as cheerio from "cheerio";
import { z } from "zod";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Bank of Ceylon: `/personal-banking/card-offers/<category>` shows the first offers; the page's own
// "more offers" button calls the same URL with `?page=N` and gets JSON `{ html, finish }`, six cards at a time.
const BASE = "https://www.boc.lk";
const LIST_URL = `${BASE}/personal-banking/card-offers`;
const MAX_PAGES = 60;

/** BOC category slug -> our category. Slugs that are not shop types are read from the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  "travel-and-leisure": undefined, // hotels, spas, tours: decided from the text
  supermarkets: "supermarket",
  online: "online",
  dining: "dining",
  "health-beauty": "health",
  automobile: "automotive",
  fashion: "fashion",
};
/** Pages that group by payment plan or card network, not by shop. */
const NON_SHOP = new Set(["zero-plans", "mastercard-offers", "visa-offers", "other"]);

export const BocRaw = z.object({
  categorySlug: z.string(),
  url: z.url(),
  name: z.string(),
  panel: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  expires: z.string().optional(),
  image: z.string().optional(),
});
export type BocRaw = z.infer<typeof BocRaw>;

export function cardsFromHtml(html: string, categorySlug: string): BocRaw[] {
  const $ = cheerio.load(html);
  const out: BocRaw[] = [];
  $("a.product").each((_, el) => {
    const card = $(el);
    const url = card.attr("href");
    const name = card.find("h4").first().text().replace(/\s+/g, " ").trim();
    if (!url || !name) return;
    const row = card.find("table.highligh-box tr").filter((_, tr) => /expir/i.test($(tr).text())).first();
    out.push({
      categorySlug,
      url,
      name,
      // "<p>UP TO</p><p>42% OFF*</p>": join the paragraphs with a space
      panel:
        card
          .find(".offers-panel p")
          .map((_, p) => $(p).text().replace(/\s+/g, " ").trim())
          .get()
          .filter(Boolean)
          .join(" ") || undefined,
      location: card.find(".location-name").first().text().trim() || undefined,
      description:
        card
          .find(".description p")
          .map((_, p) => $(p).text().replace(/\s+/g, " ").trim())
          .get()
          .filter(Boolean)
          .join("\n") || undefined,
      expires: row.find("td").last().text().trim() || undefined,
      image: card.find("img.offer-logo").first().attr("src") || undefined,
    });
  });
  return out;
}

export function categorySlugs(indexHtml: string): string[] {
  const slugs = new Set<string>();
  for (const m of indexHtml.matchAll(/\/personal-banking\/card-offers\/([a-z0-9-]+)["/?]/g)) slugs.add(m[1]!);
  return [...slugs];
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const slugs = categorySlugs(await ctx.http.getText(LIST_URL));
  ctx.log(`categories: ${slugs.join(", ")}`);
  const byUrl = new Map<string, BocRaw>();
  for (const slug of slugs) {
    const url = `${LIST_URL}/${slug}`;
    let cards = cardsFromHtml(await ctx.http.getText(url), slug);
    let pages = 1;
    // The page shows the first six; ?page=N returns the rest as JSON until `finish` is true.
    for (let page = 2; page <= MAX_PAGES; page++) {
      const data = await ctx.http.getJson<{ html?: string; finish?: boolean }>(`${url}?page=${page}`, {
        headers: { "x-requested-with": "XMLHttpRequest", accept: "application/json" },
      });
      cards = cards.concat(cardsFromHtml(data.html ?? "", slug));
      pages = page;
      if (data.finish || !data.html) break;
    }
    ctx.log(`${slug}: ${cards.length} offers over ${pages} page(s)`);
    for (const card of cards) {
      // Network and plan pages repeat shop offers: keep the copy from the shop category.
      const have = byUrl.get(card.url);
      if (!have || (NON_SHOP.has(have.categorySlug) && !NON_SHOP.has(card.categorySlug))) byUrl.set(card.url, card);
    }
    if (ctx.sample && byUrl.size >= ctx.sample) break;
  }
  const all = [...byUrl.values()];
  return ctx.sample ? all.slice(0, ctx.sample) : all;
}

function toOffer(raw: BocRaw): OfferDraft {
  const name = stripHtml(raw.name);
  const description = stripHtml(raw.description);
  const panel = stripHtml(raw.panel).replace(/\*/g, "").trim(); // "UP TO 42% OFF"
  const text = `${panel}\n${description}`;
  const cards = parseCards(description);
  const { offerType, value } = parseOfferType(`${description}\n${panel}`);
  const slug = new URL(raw.url).pathname.split("/").filter(Boolean).slice(-2, -1)[0]!;
  const catSlug = raw.categorySlug;
  const fromText = parseCategory(`${name} ${text}`);
  const category = NON_SHOP.has(catSlug) ? fromText : (CATEGORY_MAP[catSlug] ?? fromText);

  return {
    id: `boc-${catSlug}-${slug}`,
    bankId: "boc",
    sourceId: `${catSlug}/${slug}`,
    merchantName: name,
    category,
    title: panel ? `${panel[0]}${panel.slice(1).toLowerCase()} at ${name}` : description || name,
    description: description || panel || name,
    offerType,
    value,
    capLkr: parseCapLkr(text),
    minSpendLkr: parseMinSpend(text),
    days: parseDays(description),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    eligibilityText: description || undefined,
    location: raw.location,
    validUntil: parseDate(raw.expires),
    imageUrl: raw.image,
    sourceUrl: raw.url,
  };
}

export const boc: BankAdapter = {
  bankId: "boc",
  fetchRaw,
  toOffers(raw) {
    return raw.map((r) => toOffer(BocRaw.parse(r)));
  },
};

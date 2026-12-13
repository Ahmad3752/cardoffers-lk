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
import { withBrowser } from "../lib/browser";
import { mapPool } from "../lib/pool";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Seylan (Laravel site): `/promotions/cards/<category>?type[]=credit_card|debit_card&page=N` lists 6 offers a page.
// Each card has the shop, a one-line summary and the dates (inside its "add to calendar" link).
const BASE = "https://www.seylan.lk";
const INDEX_URL = `${BASE}/promotions/cards?type[]=credit_card`;
const TYPES = ["credit_card", "debit_card"] as const;
const MAX_PAGES = 120;

/** Seylan category slug -> our category. Slugs that are not shop types are read from the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  auto: "automotive",
  "banquets-events": "leisure",
  dining: "dining",
  education: undefined,
  electronics: "electronics",
  health: "health",
  insurance: undefined,
  jewelry: "fashion",
  kiddies: "fashion",
  lifestyle: undefined,
  "local-travel": "travel",
  "online-deals": "online",
  "overseas-travel": "travel",
  "salon-spa": "leisure",
  "shoes-accessories": "fashion",
  solar: "home",
  style: "fashion",
  supermarket: "supermarket",
  wellness: "health",
};

export const SeylanRaw = z.object({
  categorySlug: z.string(),
  /** Card types whose listing includes this offer. */
  cardTypes: z.array(z.enum(TYPES)).min(1),
  url: z.url(),
  name: z.string(),
  summary: z.string(),
  from: z.string().optional(),
  until: z.string().optional(),
  image: z.string().optional(),
  /** From the offer's own page: the full headline, the validity sentence and the terms. */
  detail: z
    .object({ headline: z.string().optional(), validText: z.string().optional(), terms: z.string().optional() })
    .nullable()
    .optional(),
});
export type SeylanRaw = z.infer<typeof SeylanRaw>;

/** The calendar link carries the dates: `...&dates=20261226/20261227&...`. */
export function calendarDates(href: string | undefined): { from?: string; until?: string } {
  const m = /dates=(\d{8})\/(\d{8})/.exec(href ?? "");
  if (!m) return {};
  const iso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return { from: iso(m[1]!), until: iso(m[2]!) };
}

/** Offer cards on one listing page. */
export function cardsFromHtml(html: string, categorySlug: string, cardType: (typeof TYPES)[number]): SeylanRaw[] {
  const $ = cheerio.load(html);
  const out: SeylanRaw[] = [];
  $(".promotion-item").each((_, el) => {
    const item = $(el);
    const url = item.find("a.new-promotion-btn").first().attr("href");
    const name = item.find(".new-promotion-title").first().text().trim();
    if (!url || !name) return;
    const dates = calendarDates(item.find(".calender a").first().attr("href"));
    out.push({
      categorySlug,
      cardTypes: [cardType],
      url: new URL(url, BASE).href,
      name,
      summary: item.find(".new-promotion-dis").first().text().trim(),
      ...dates,
      image: item.find("img.new-promotion-img").first().attr("src") || undefined,
    });
  });
  return out;
}

/** The offer's own page: headline, "Details / Promotions" (validity) and "Terms and Conditions". */
export function detailFromHtml(html: string): NonNullable<SeylanRaw["detail"]> {
  const $ = cheerio.load(html);
  const box = $(".offer-detail").first();
  // A <li> often wraps a <p>: keep each line once.
  const lines = (el: cheerio.Cheerio<any>) =>
    [
      ...new Set(
        el
          .find("p, li")
          .map((_, n) => $(n).text().replace(/\s+/g, " ").trim())
          .get()
          .filter(Boolean),
      ),
    ].join("\n");
  const section = (title: string) => box.find("h4").filter((_, h) => $(h).text().trim().startsWith(title)).first();
  const details = section("Details");
  const terms = section("Terms");
  return {
    headline: box.find("p.h44").first().text().replace(/\s+/g, " ").trim() || undefined,
    validText: details.length ? details.nextUntil("h4").text().replace(/\s+/g, " ").trim() || undefined : undefined,
    terms: terms.length ? lines(terms.nextAll(".des").first()) || undefined : undefined,
  };
}

export function categorySlugs(indexHtml: string): string[] {
  const slugs = new Set<string>();
  for (const m of indexHtml.matchAll(/\/promotions\/cards\/([a-z0-9-]+)["?]/g)) slugs.add(m[1]!);
  return [...slugs];
}

function lastPage(html: string): number {
  const pages = [...html.matchAll(/(?:\?|&|&amp;)page=(\d+)/g)].map((m) => Number(m[1]));
  return Math.min(MAX_PAGES, Math.max(1, ...pages));
}

type GetText = (url: string) => Promise<string>;

/**
 * Plain requests first (they work from a home connection). From cloud servers such as GitHub's,
 * Seylan's firewall answers with a JavaScript challenge page (HTTP 202, no offers), so then the
 * same crawl runs in a real Chrome (step 2 of the block escalation in CLAUDE.md).
 */
async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const index = await ctx.http.getText(INDEX_URL);
  if (categorySlugs(index).length > 0) {
    return crawl(ctx, (url) => (url === INDEX_URL ? Promise.resolve(index) : ctx.http.getText(url)), 2);
  }
  ctx.log("plain requests get a challenge page; passing it in Chrome, then reading with its cookie");
  return withBrowser(
    async (getHtml, session) => {
      // Only one thing uses the Chrome tab at a time (the detail crawl runs two requests at once).
      let queue: Promise<unknown> = Promise.resolve();
      const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
        const run = queue.then(task);
        queue = run.catch(() => undefined);
        return run;
      };

      let headers: Record<string, string> = {};
      let passes = 0;
      // Load the index in Chrome until it really lists categories: the challenge has then run and
      // set its cookie. Plain requests carry that cookie and Chrome's User-Agent afterwards.
      const pass = () =>
        exclusive(async () => {
          passes++;
          const deadline = Date.now() + 90_000;
          let html = await getHtml(INDEX_URL);
          while (categorySlugs(html).length === 0 && Date.now() < deadline) html = await getHtml(INDEX_URL);
          headers = {
            "user-agent": await session.userAgent(),
            cookie: await session.cookieHeader(INDEX_URL),
            accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "accept-language": "en-US,en;q=0.9",
          };
          return html;
        });

      const index = await pass();
      const get: GetText = async (url) => {
        if (url === INDEX_URL) return index;
        let html = await ctx.http.getText(url, { headers });
        if (isRealPage(html)) return html;
        // The cookie expired (the challenge came back): pass it again, a limited number of times.
        if (passes < 30) {
          ctx.log("challenge again; passing it in Chrome");
          await pass();
          html = await ctx.http.getText(url, { headers });
          if (isRealPage(html)) return html;
        }
        return exclusive(() => getHtml(url)); // last resort: this page in Chrome itself
      };
      return crawl(ctx, get, 2);
    },
    { waitUntil: "domcontentloaded", waitFor: isRealPage, settleMs: 500, gapMs: 700, timeoutMs: 45_000 },
  );
}

/**
 * The firewall's challenge page is small and has an empty <title> (seen 13 Dec 2026), and its DOM
 * grows while the challenge runs, so size alone is not enough. Every real Seylan page has a title.
 */
export function isRealPage(html: string): boolean {
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? "";
  return html.length > 5000 && title.length > 0;
}

async function crawl(ctx: FetchCtx, get: GetText, detailConcurrency: number): Promise<SeylanRaw[]> {
  const slugs = categorySlugs(await get(INDEX_URL));
  ctx.log(`categories: ${slugs.join(", ")}`);
  if (slugs.length === 0) throw new Error("no promotion categories on the index page");
  const byUrl = new Map<string, SeylanRaw>();
  for (const slug of slugs) {
    for (const type of TYPES) {
      const first = `${BASE}/promotions/cards/${slug}?type%5B0%5D=${type}`;
      const html = await get(first);
      const pages = lastPage(html);
      let found = 0;
      for (let page = 1; page <= pages; page++) {
        const body = page === 1 ? html : await get(`${first}&page=${page}`);
        for (const card of cardsFromHtml(body, slug, type)) {
          found++;
          // The same offer can sit in several categories and in both card types: keep one record, remember both types.
          const have = byUrl.get(card.url);
          if (!have) byUrl.set(card.url, card);
          else if (!have.cardTypes.includes(type)) have.cardTypes.push(type);
        }
      }
      ctx.log(`${slug} ${type}: ${found} cards over ${pages} page(s)`);
    }
    if (ctx.sample && byUrl.size >= ctx.sample) break;
  }
  const all = [...byUrl.values()];
  const picked = ctx.sample ? all.slice(0, ctx.sample) : all;
  // The list has only a cut-off summary and no real dates: read each offer's own page.
  ctx.log(`reading ${picked.length} offer pages`);
  return mapPool(picked, detailConcurrency, async (card) => {
    try {
      return { ...card, detail: detailFromHtml(await get(card.url)) };
    } catch (e) {
      ctx.log(`detail failed (${card.url}): ${(e as Error).message}`); // keep the card
      return { ...card, detail: null };
    }
  });
}

function toOffer(raw: SeylanRaw, today: string): OfferDraft {
  const name = stripHtml(raw.name);
  const cut = stripHtml(raw.summary).replace(/\.\.\.$/, "").trim();
  const summary = stripHtml(raw.detail?.headline) || cut; // the list cuts the sentence off
  const terms = stripHtml(raw.detail?.terms) || undefined;
  const text = `${name}\n${summary}\n${terms ?? ""}`;
  const validity = parseValidity(stripHtml(raw.detail?.validText), today);
  const cards = parseCards(`${summary}\n${terms ?? ""}`);
  const kinds = new Set(cards.kinds);
  for (const t of raw.cardTypes) kinds.add(t === "credit_card" ? "credit" : "debit");
  const { offerType, value } = parseOfferType(summary || name);
  const slug = new URL(raw.url).pathname.split("/").filter(Boolean).pop()!;
  const fromText = parseCategory(`${name} ${summary}`);

  return {
    id: `seylan-${slug}`,
    bankId: "seylan",
    sourceId: slug,
    merchantName: name,
    category: CATEGORY_MAP[raw.categorySlug] ?? fromText,
    title: summary || name,
    description: summary || name,
    offerType,
    value,
    terms,
    capLkr: parseCapLkr(text),
    minSpendLkr: parseMinSpend(text),
    days: parseDays(`${summary} ${stripHtml(raw.detail?.validText)}`),
    cardKinds: [...kinds],
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    validFrom: validity.validFrom ?? parseDate(raw.from),
    validUntil: validity.validUntil ?? parseDate(raw.until),
    imageUrl: raw.image ? new URL(raw.image, BASE).href : undefined,
    sourceUrl: raw.url,
  };
}

export const seylan: BankAdapter = {
  bankId: "seylan",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(SeylanRaw.parse(r), today));
  },
};

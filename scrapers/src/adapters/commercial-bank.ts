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
import { BROWSER_HEADERS } from "../lib/http";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Commercial Bank: CloudFront rejects our own User-Agent with 403 but serves a browser one
// (escalation step 1 in CLAUDE.md). One list page has every offer as a card (badge, category,
// title, validity); each offer page has the full terms.
const BASE = "https://www.combank.lk";
const LIST_URL = `${BASE}/rewards-promotions`;
/** Extra wait before each offer page, on top of PoliteHttp's per-host gap. */
const DETAIL_GAP_MS = 2500;

/** URL category slug -> our category. Slugs that are not shop types fall back to the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  auto: "automotive",
  "fashion-jewellery": "fashion",
  "food-restaurants": "dining",
  "furniture-appliances": "home",
  healthcare: "health",
  leisure: "leisure",
  "mobile-electronic-equipment": "electronics",
  "online-shopping": "online",
  supermarket: "supermarket",
  travel: "travel",
};

export const CombankRaw = z.object({
  url: z.string(),
  slug: z.string(),
  title: z.string(),
  badge: z.string().optional(),
  dateText: z.string().optional(),
  image: z.string().optional(),
  detail: z
    .object({
      validText: z.string().optional(),
      terms: z.string().optional(),
      image: z.string().optional(),
    })
    .nullable()
    .optional(),
});
export type CombankRaw = z.infer<typeof CombankRaw>;

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;
const bgUrl = (style: string | undefined) => /url\(['"]?([^'")]+)/.exec(style ?? "")?.[1];

/** Offer cards on the list page, deduped by URL. */
export function listFromHtml(html: string): CombankRaw[] {
  const $ = cheerio.load(html);
  const out = new Map<string, CombankRaw>();
  $("a.reward").each((_, a) => {
    const link = $(a);
    const url = link.attr("href")?.trim();
    const m = url && /\/rewards-promotion\/([^/]+)\/([^/?#]+)/.exec(url);
    const title = clean(link.find("h3").first().text());
    if (!url || !m || !title || out.has(url)) return;
    out.set(url, {
      url,
      slug: m[1]!,
      title,
      // "Up to30%Off": the <p>s have no spaces between them
      badge: clean(link.find(".offer-tag p").map((_, p) => $(p).text()).get().join(" ")),
      dateText: clean(link.find(".valid-date").first().text()),
      image: bgUrl(link.find(".reward-image").attr("style")),
    });
  });
  return [...out.values()];
}

/** The offer page: validity line under the title, terms list, full-size picture. */
export function detailFromHtml(html: string): NonNullable<CombankRaw["detail"]> {
  const $ = cheerio.load(html);
  const items = $(".reward-content .editor-content")
    .first()
    .find("li, p")
    .filter((_, el) => $(el).children("li, p").length === 0)
    .map((_, el) => clean($(el).text()))
    .get()
    .filter((t) => t && !/^(?:offer\s+)?terms (?:and|&) conditions:?$/i.test(t));
  return {
    validText: clean($(".news-banner-content .prominent").first().text()),
    terms: items.length ? items.join("\n") : undefined,
    image: $(".reward-content figure.reward-image img").first().attr("src")?.trim(),
  };
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const get = (url: string) => ctx.http.getText(url, { headers: BROWSER_HEADERS });
  let list = listFromHtml(await get(LIST_URL));
  ctx.log(`list: ${list.length} offers`);
  if (ctx.sample) list = list.slice(0, ctx.sample);
  const out: CombankRaw[] = [];
  // CloudFront answers 403 after ~75 quick requests from one IP. Go slowly, and after the
  // first 403 stop asking: the list card alone still has title, badge, category and dates.
  let blocked = false;
  for (const item of list) {
    let detail: CombankRaw["detail"] = null;
    if (!blocked) {
      try {
        await new Promise((r) => setTimeout(r, DETAIL_GAP_MS));
        detail = detailFromHtml(await get(item.url));
      } catch (e) {
        const msg = (e as Error).message;
        blocked = /blocked/i.test(msg);
        ctx.log(`detail failed for ${item.url}: ${msg}${blocked ? " (stopping detail requests)" : ""}`);
      }
    }
    out.push({ ...item, detail });
  }
  return out;
}

const MERCHANT_PATTERNS = [
  // "... at The English Cake Company with ComBank ..."
  /\b(?:at|from)\s+(.+?)\s+(?:with|using|for)\s+(?:your\s+)?ComBank\b/i,
  // "... with Sri Lankan Airlines using ComBank ..."
  /\bwith\s+(.+?)\s+using\s+(?:your\s+)?ComBank\b/i,
  // "... when you pay using the MintPay App"
  /\busing\s+(?:the\s+)?(\S+(?:\s+\S+)?)\s+App\b/i,
];

/** The merchant named in an offer title, if the title names one. */
export function merchantFromTitle(title: string): string | undefined {
  for (const re of MERCHANT_PATTERNS) {
    const name = re
      .exec(title)?.[1]
      ?.replace(/\s+(?:and win|now and pay later|for the total bill|for online orders)\b.*$/i, "")
      .replace(/^['"‘’]+|['"‘’]+$/g, "")
      .trim();
    if (name && !/^(?:(?:your|our|the)\s+(?:favourite|dream|next)|selected)\b/i.test(name)) return name;
  }
  return undefined;
}

function toOffer(raw: CombankRaw, today: string): OfferDraft {
  const title = stripHtml(raw.title);
  const terms = stripHtml(raw.detail?.terms);
  const text = `${title}\n${terms}`;
  const merchantName = merchantFromTitle(title) ?? title;
  const cards = parseCards(text);
  const badge = raw.badge ?? "";
  // The badge has the headline value ("Up to 30% Off"); "Best Offer" has none, so use the text.
  const { offerType, value } = /%/.test(badge) ? parseOfferType(badge) : parseOfferType(text);
  const validText = raw.detail?.validText ?? raw.dateText;
  const validity = parseValidity(validText, today);
  const id = raw.url.replace(/\/+$/, "").split("/").pop()!;

  return {
    id: `commercial-bank-${id}`.slice(0, 200),
    bankId: "commercial-bank",
    sourceId: id,
    merchantName,
    category: CATEGORY_MAP[raw.slug] ?? parseCategory(`${merchantName} ${text}`),
    title,
    description: terms ? `${title}\n${terms}` : title,
    terms: terms || undefined,
    offerType,
    value,
    capLkr: offerType === "installment" ? undefined : parseCapLkr(terms),
    minSpendLkr: parseMinSpend(terms),
    days: parseDays(`${validText ?? ""}`),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.image ?? raw.detail?.image,
    sourceUrl: raw.url,
  };
}

export const commercialBank: BankAdapter = {
  bankId: "commercial-bank",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(CombankRaw.parse(r), today));
  },
};

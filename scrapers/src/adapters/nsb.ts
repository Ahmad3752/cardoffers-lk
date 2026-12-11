import {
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

// NSB (WordPress): every offer is a blog post in /category/card-offers/ (a few pages of ten).
// The list shows only an excerpt, so each post is fetched for its full text and picture.
// The REST API answers 500, so we read the public pages. Many posts are old: validity comes from the text.
const BASE = "https://www.nsb.lk";
const LIST_URL = `${BASE}/category/card-offers/`;

export const NsbRaw = z.object({
  url: z.url(),
  title: z.string(),
  excerpt: z.string().optional(),
  /** Full post text, one line per paragraph or bullet. */
  body: z.string().optional(),
  image: z.string().optional(),
});
export type NsbRaw = z.infer<typeof NsbRaw>;

export function listFromHtml(html: string): Pick<NsbRaw, "url" | "title" | "excerpt">[] {
  const $ = cheerio.load(html);
  const out: Pick<NsbRaw, "url" | "title" | "excerpt">[] = [];
  $(".media-center-item").each((_, el) => {
    const item = $(el);
    const url = item.find("a.btn-1").first().attr("href");
    const title = item.find("h5").first().text().replace(/\s+/g, " ").trim();
    if (!url || !title) return;
    out.push({ url, title, excerpt: item.find(".media-center-content p").first().text().replace(/\s+/g, " ").trim() });
  });
  return out;
}

export function lastListPage(html: string): number {
  const pages = [...html.matchAll(/category\/card-offers\/page\/(\d+)/g)].map((m) => Number(m[1]));
  return Math.min(30, Math.max(1, ...pages));
}

export function postFromHtml(html: string): { body: string; image?: string } {
  const $ = cheerio.load(html);
  const content = $(".media-center-content").first();
  const image = content.find("img").first().attr("src");
  content.find("img, script, style").remove();
  const body = content
    .find("p, li")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .join("\n");
  return { body, image };
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const first = await ctx.http.getText(LIST_URL);
  const pages = lastListPage(first);
  const posts = listFromHtml(first);
  for (let p = 2; p <= pages; p++) posts.push(...listFromHtml(await ctx.http.getText(`${LIST_URL}page/${p}/`)));
  ctx.log(`${posts.length} posts over ${pages} page(s)`);
  const unique = [...new Map(posts.map((p) => [p.url, p])).values()];
  const out: NsbRaw[] = [];
  for (const post of ctx.sample ? unique.slice(0, ctx.sample) : unique) {
    try {
      out.push({ ...post, ...postFromHtml(await ctx.http.getText(post.url)) });
    } catch (e) {
      ctx.log(`post failed (${post.url}): ${(e as Error).message}`);
      out.push(post); // the excerpt still has the headline
    }
  }
  return out;
}

/** "Enjoy a 20% off at Kelly Felder with your NSB Mastercard Debit Card!" and "Enjoy 10% off @ Galis Lingerie with NSB Debit Card" -> the shop */
export function merchantFrom(title: string): string {
  const t = stripHtml(title);
  const m =
    /(?:\b(?:at|in|from|on)\s+|@\s*)(.+?)\s+(?:with|by)\s+(?:your\s+)?NSB\b/i.exec(t) ?? /^(.+?)\s+[–-]\s/.exec(t);
  return m?.[1]?.trim() || t.replace(/[!.]+$/, "");
}

function toOffer(raw: NsbRaw, today: string): OfferDraft {
  const title = stripHtml(raw.title).replace(/[!.]+$/, "");
  const merchantName = merchantFrom(raw.title);
  const body = stripHtml(raw.body ?? raw.excerpt ?? "");
  const text = `${title}\n${body}`;
  const cards = parseCards(text);
  const kinds = new Set(cards.kinds);
  if (/\bdebit\b/i.test(title)) kinds.add("debit");
  const { offerType, value } = parseOfferType(`${title}\n${body}`);
  const validity = parseValidity(body, today);
  const slug = new URL(raw.url).pathname.split("/").filter(Boolean).pop()!;

  return {
    id: `nsb-${slug}`,
    bankId: "nsb",
    sourceId: slug,
    merchantName,
    category: parseCategory(`${merchantName} ${text}`),
    title,
    description: body || title,
    offerType,
    value,
    capLkr: parseCapLkr(text),
    minSpendLkr: parseMinSpend(text),
    days: parseDays(body),
    cardKinds: [...kinds],
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.image,
    sourceUrl: raw.url,
  };
}

export const nsb: BankAdapter = {
  bankId: "nsb",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(NsbRaw.parse(r), today));
  },
};

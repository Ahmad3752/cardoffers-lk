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
import { z } from "zod";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// HNB's site (www.hnb.lk, a React app) reads offers from venus.hnb.lk. Verified 11 Dec 2026:
//   GET /api/get_all_card_promotion_categories        -> { data: [{ id, category, isPublished }] }
//   GET /api/get_all_web_card_promos?page&limit[&cat=<id>][&cardType=debit]
//       -> { page, limit, total, totalPages, data: [{ id, title, thumb, merchant, cardType, to, valid }] }
//   GET /api/get_web_card_promo?id=<id>               -> { title, thumb, from, to, cardType, content(HTML), merchant }
const API = "https://venus.hnb.lk/api";
const IMAGE_BASE = "https://assets.hnb.lk/atdi/";
// The site has no per-offer page; link to the card promotions list.
const SOURCE_URL = "https://www.hnb.lk/personal/promotions/card-promotions";
const PAGE_SIZE = 500;

/**
 * HNB category name -> our Category. `{ fallback }` = derive from the offer text first
 * (HNB's broad buckets mix e.g. electronics and supermarkets), use the fallback if that finds nothing.
 */
const CATEGORY_MAP: Record<string, Category | { fallback: Category }> = {
  Hotel: "hotels",
  Travel: "travel",
  Dining: "dining",
  Shopping: { fallback: "other" },
  Lifestyle: { fallback: "leisure" },
  Online: "online",
  Autocare: "automotive",
  Other: { fallback: "other" },
  Fashion: "fashion",
  Hospitals: "health",
  Jewellery: "fashion",
  Education: "other",
  "Solar Solutions": "home",
};
/** Membership programmes, not merchant categories. */
const PROGRAMMES = new Set(["Priority Circle", "The Club", "Club Elite"]);

const ListItem = z.object({
  id: z.number(),
  title: z.string(),
  thumb: z.string().nullish(),
  merchant: z.string().nullish(),
  cardType: z.string().nullish(),
  to: z.string().nullish(),
  valid: z.string().nullish(),
});
const ListPage = z.object({ total: z.number(), totalPages: z.number(), data: z.array(ListItem) });
const Categories = z.object({
  data: z.array(z.object({ id: z.number(), category: z.string(), isPublished: z.string().nullish() })),
});
const Detail = z.object({
  title: z.string().nullish(),
  from: z.string().nullish(),
  to: z.string().nullish(),
  cardType: z.string().nullish(),
  content: z.string().nullish(),
  merchant: z.string().nullish(),
});

/** One raw record per offer: list item + HNB categories it appears under + detail (if fetched). */
export const HnbRaw = z.object({
  item: ListItem,
  categories: z.array(z.string()),
  detail: Detail.nullable(),
});
export type HnbRaw = z.infer<typeof HnbRaw>;

async function listAll(ctx: FetchCtx, query: string, maxItems?: number) {
  const items: z.infer<typeof ListItem>[] = [];
  const limit = maxItems ?? PAGE_SIZE;
  for (let page = 1; ; page++) {
    const res = ListPage.parse(await ctx.http.getJson(`${API}/get_all_web_card_promos?page=${page}&limit=${limit}${query}`));
    items.push(...res.data);
    if (maxItems || page >= res.totalPages || res.data.length === 0) break;
  }
  return items;
}

async function fetchRaw(ctx: FetchCtx): Promise<HnbRaw[]> {
  const cats = Categories.parse(await ctx.http.getJson(`${API}/get_all_card_promotion_categories`)).data.filter(
    (c) => c.isPublished !== "No",
  );

  // Category per offer id, from the per-category lists.
  const categoriesById = new Map<number, string[]>();
  const sampleItems = new Map<number, z.infer<typeof ListItem>>();
  const perCategory = await Promise.all(cats.map(async (c) => ({ c, items: await listAll(ctx, `&cat=${c.id}`, ctx.sample) })));
  for (const { c, items } of perCategory) {
    for (const item of items) {
      categoriesById.set(item.id, [...(categoriesById.get(item.id) ?? []), c.category]);
      if (ctx.sample) sampleItems.set(item.id, item);
    }
  }

  const items = ctx.sample ? [...sampleItems.values()] : await listAll(ctx, "");
  ctx.log(`${items.length} offers listed in ${cats.length} categories; fetching details`);

  let failed = 0;
  const raw = await Promise.all(
    items.map(async (item): Promise<HnbRaw> => {
      let detail: z.infer<typeof Detail> | null = null;
      try {
        detail = Detail.parse(await ctx.http.getJson(`${API}/get_web_card_promo?id=${item.id}`));
      } catch (err) {
        failed++;
        if (failed <= 3) ctx.log(`detail ${item.id} failed: ${err instanceof Error ? err.message : err}`);
      }
      return { item, categories: categoriesById.get(item.id) ?? [], detail };
    }),
  );
  if (failed) ctx.log(`${failed} detail requests failed; those offers use list data only`);
  return raw;
}

/** Split HNB's "Label: value" content into sections (Merchant, Offer, Period, Eligibility, terms...). */
export function splitSections(text: string): { offer: string; eligibility?: string; location?: string; terms?: string } {
  const lines = text.split("\n");
  const sections: Record<string, string[]> = {};
  let current = "intro";
  // Any short "Label:" at the start of a line opens a section ("Contact No:", "Location(s) / Outlet(s):",
  // "HNB INSTALLMENT PROMOTION TERMS AND CONDITIONS:"). Bullet lines ("- ...") never do.
  const heading = /^([A-Za-z][A-Za-z0-9 ()/&.'-]{1,60}?)\s*:\s*(.*)$/;
  for (const line of lines) {
    const m = line.startsWith("- ") ? null : heading.exec(line);
    if (m) {
      const label = m[1]!.toLowerCase();
      current = /terms|conditions/.test(label)
        ? "terms"
        : /^offers?$/.test(label)
          ? "offer"
          : /^elig/.test(label)
            ? "eligibility"
            : /^(locations?|address|outlets?|location\(s\))/.test(label)
              ? "location"
              : label;
      if (current === "terms") (sections.terms ??= []).push(line);
      else if (m[2]) (sections[current] ??= []).push(m[2]);
      else sections[current] ??= [];
      continue;
    }
    (sections[current] ??= []).push(line);
  }
  const join = (k: string) => sections[k]?.join("\n").trim() || undefined;
  return {
    offer: join("offer") ?? join("intro") ?? "",
    eligibility: join("eligibility"),
    location: join("location"),
    terms: join("terms"),
  };
}

function mapCategory(hnbCategories: string[], text: string): Category {
  for (const name of hnbCategories) {
    if (PROGRAMMES.has(name)) continue;
    const mapped = CATEGORY_MAP[name];
    if (typeof mapped === "string") return mapped;
    if (mapped) {
      const parsed = parseCategory(text);
      return parsed === "other" ? mapped.fallback : parsed;
    }
  }
  return parseCategory(text);
}

/**
 * HNB's `merchant` is sometimes its own logo label ("HNB CC logo", "HNB Credit Cards New").
 * Then take the merchant from the title ("... at Classic Travels"), else the title itself.
 */
export function merchantFrom(merchant: string, title: string): string {
  const m = merchant.replace(/\s+new$/i, "").trim();
  if (m && !/\bhnb\b|\blogo\b/i.test(m)) return m;
  const at = /\bat\s+([^.,+]+?)\s*$/i.exec(title);
  return at?.[1]?.trim() || title;
}

function toOffer(raw: HnbRaw): OfferDraft {
  const { item, detail } = raw;
  const title = stripHtml(detail?.title ?? item.title);
  const merchantName = merchantFrom(stripHtml(detail?.merchant ?? item.merchant ?? ""), title);
  const text = stripHtml(detail?.content);
  const sections = splitSections(text);
  const description = sections.offer || title;
  const eligibilityText = sections.eligibility;

  const cardType = (detail?.cardType ?? item.cardType ?? "").toLowerCase();
  const cards = parseCards(eligibilityText);
  const kinds = new Set(cards.kinds);
  if (cardType === "credit" || cardType === "debit") kinds.add(cardType);

  const { offerType, value } = parseOfferType(`${title}\n${description}`);
  // Caps and minimum spends often sit in the terms ("Maximum discount per card Rs. 5,000").
  const offerText = `${title}\n${description}\n${sections.terms ?? ""}`;

  return {
    id: `hnb-${item.id}`,
    bankId: "hnb",
    sourceId: String(item.id),
    merchantName,
    category: mapCategory(raw.categories, `${merchantName} ${title} ${description}`),
    title,
    description,
    terms: sections.terms,
    offerType,
    value,
    // An installment offer's "up to Rs.1 Mn" is a transaction limit, not a discount cap.
    capLkr: offerType === "installment" ? undefined : parseCapLkr(offerText),
    minSpendLkr: parseMinSpend(offerText),
    days: parseDays(description),
    cardKinds: [...kinds],
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    eligibilityText,
    location: sections.location,
    validFrom: parseDate(detail?.from),
    validUntil: parseDate(detail?.to ?? item.to),
    imageUrl: item.thumb ? IMAGE_BASE + item.thumb.split("/").map(encodeURIComponent).join("/") : undefined,
    sourceUrl: SOURCE_URL,
  };
}

export const hnb: BankAdapter = {
  bankId: "hnb",
  fetchRaw,
  toOffers(raw) {
    return raw.map((r) => toOffer(HnbRaw.parse(r)));
  },
};

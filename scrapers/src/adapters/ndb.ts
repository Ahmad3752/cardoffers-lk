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

// NDB (ASP.NET site): the list page shows every offer as a card; each card links to a small
// detail page with the validity text and "Special Conditions" (minimum bill, maximum discount).
const BASE = "https://www.ndbbank.com";
const LIST_URL = `${BASE}/cards/card-offers`;

/** NDB category name -> our category. Names that are not shop types fall back to the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  automobile: "automotive",
  "clothing & accessories": "fashion",
  "hospital & healthcare": "health",
  "hotels & villas": "hotels",
  "jewellery & watches": "fashion",
  "online stores": "online",
  "restaurants & pubs": "dining",
  supermarkets: "supermarket",
  "travel & transport": "travel",
  "wellness & beauty care": "health",
};

export const NdbRaw = z.object({
  id: z.string(),
  headline: z.string(),
  merchant: z.string().optional(),
  typeText: z.string().optional(),
  dateText: z.string().optional(),
  image: z.string().optional(),
  logo: z.string().optional(),
  detail: z
    .object({
      category: z.string().optional(),
      validText: z.string().optional(),
      conditions: z.string().optional(),
      address: z.string().optional(),
    })
    .nullable()
    .optional(),
});
export type NdbRaw = z.infer<typeof NdbRaw>;

const clean = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;
const absolute = (url: string | undefined) => {
  const u = url?.trim();
  return u ? new URL(u, BASE).href : undefined;
};

/** Offer cards on the list page, deduped by offer id. */
export function listFromHtml(html: string): NdbRaw[] {
  const $ = cheerio.load(html);
  const out = new Map<string, NdbRaw>();
  $('a[href*="/offer-details/"]').each((_, a) => {
    const link = $(a);
    const id = /offer-details\/(\d+)/.exec(link.attr("href") ?? "")?.[1];
    const headline = clean(link.find("h5.card-title").first().text());
    if (!id || !headline || out.has(id)) return;
    const imgs = link.find("img");
    out.set(id, {
      id,
      headline,
      merchant: clean(link.find("p.card-title").first().text()),
      typeText: clean(link.find("p.text-muted").first().text()),
      dateText: clean(link.find("p.offer-date").first().text()),
      image: absolute(imgs.eq(0).attr("src")),
      logo: absolute(imgs.eq(1).attr("src")),
    });
  });
  return [...out.values()];
}

/** The detail page: breadcrumb category, validity sentence, conditions, address. */
export function detailFromHtml(html: string): NonNullable<NdbRaw["detail"]> {
  const $ = cheerio.load(html);
  const main = $("main").first();
  const category = clean(main.find("li.breadcrumb-item.active").first().text());
  const validText = clean(
    main
      .find("p")
      .filter((_, p) => /offer valid period/i.test($(p).text()))
      .first()
      .text()
      .replace(/offer valid period\s*:?/i, ""),
  );
  const conditions = $("<div>")
    .html(main.find("h5:contains('Special Conditions')").first().next("div").html() ?? "")
    .find("p")
    .map((_, p) => clean($(p).text()))
    .get()
    .filter(Boolean)
    .join("\n");
  const lines = main
    .text()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const addressAt = lines.findIndex((l) => l === "Address");
  return {
    category,
    validText,
    conditions: conditions || undefined,
    address: addressAt >= 0 ? lines[addressAt + 1] : undefined,
  };
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  let list = listFromHtml(await ctx.http.getText(LIST_URL));
  ctx.log(`list: ${list.length} offers`);
  if (ctx.sample) list = list.slice(0, ctx.sample);
  const out: NdbRaw[] = [];
  for (const item of list) {
    let detail: NdbRaw["detail"] = null;
    try {
      detail = detailFromHtml(await ctx.http.getText(`${LIST_URL}/offer-details/${item.id}`));
    } catch (e) {
      ctx.log(`detail ${item.id} failed: ${(e as Error).message}`); // keep the card; it has the headline and date
    }
    out.push({ ...item, detail });
  }
  return out;
}

function toOffer(raw: NdbRaw, today: string): OfferDraft {
  const headline = stripHtml(raw.headline);
  const merchantName = stripHtml(raw.merchant ?? "") || headline;
  const conditions = stripHtml(raw.detail?.conditions);
  const text = `${headline}\n${conditions}`;
  const cards = parseCards(`${raw.typeText ?? ""} ${text}`);
  const { offerType, value } = parseOfferType(headline);
  const catName = raw.detail?.category?.toLowerCase();
  const fromText = parseCategory(`${merchantName} ${text}`);
  const validity = parseValidity(raw.detail?.validText ?? raw.dateText, today);

  return {
    id: `ndb-${raw.id}`,
    bankId: "ndb",
    sourceId: raw.id,
    merchantName,
    category: (catName ? CATEGORY_MAP[catName] : undefined) ?? fromText,
    title: headline,
    description: conditions ? `${headline}\n${conditions}` : headline,
    terms: conditions || undefined,
    offerType,
    value,
    // An installment plan's "Maximum LKR 2 mn" limits the transaction, not a discount.
    capLkr: offerType === "installment" ? undefined : parseCapLkr(conditions),
    minSpendLkr: parseMinSpend(`${headline}\n${conditions}`),
    days: parseDays(`${raw.detail?.validText ?? ""} ${conditions}`),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    eligibilityText: raw.typeText,
    location: raw.detail?.address,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.logo ?? raw.image,
    sourceUrl: `${LIST_URL}/offer-details/${raw.id}`,
  };
}

export const ndb: BankAdapter = {
  bankId: "ndb",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(NdbRaw.parse(r), today));
  },
};

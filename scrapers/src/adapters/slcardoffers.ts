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

// Fallback source (owner decision, 13 Dec 2026, see CLAUDE.md): for a bank we cannot read
// directly, read its offers from slcardoffers.com, another aggregator whose robots.txt allows
// all crawlers. Its list is `/?bank=<slug>&page=N` (12 a page); each offer page has a
// schema.org `Offer` (JSON-LD) and a details list (eligible cards, merchant, location, last
// checked) plus the bank links. Offers keep the bank's link as `sourceUrl` and `via` marks
// where we read them. Their data can be old: "Last checked" is kept in the description.
const SITE = "https://www.slcardoffers.com";
export const VIA = "slcardoffers.com";
/** Extra wait before each offer page, on top of PoliteHttp's per-host gap. */
const PAGE_GAP_MS = 1500;

const CATEGORY_NAMES: Record<string, Category> = {
  "hotels & resorts": "hotels",
  dining: "dining",
  "home & living": "home",
  "travel & airlines": "travel",
  "health & wellness": "health",
  "fashion & retail": "fashion",
  electronics: "electronics",
  automotive: "automotive",
  supermarkets: "supermarket",
  "leisure & entertainment": "leisure",
  online: "online",
  fuel: "fuel",
  other: "other",
};

export const AggregatorRaw = z.object({
  id: z.string(),
  url: z.string(),
  name: z.string(),
  description: z.string().optional(),
  category: z.string().optional(),
  merchant: z.string().optional(),
  validFrom: z.string().optional(),
  validThrough: z.string().optional(),
  value: z.string().optional(),
  image: z.string().optional(),
  details: z.record(z.string(), z.string()),
  bankUrl: z.string().optional(),
  termsUrl: z.string().optional(),
});
export type AggregatorRaw = z.infer<typeof AggregatorRaw>;

/** Offer page links on one list page, and whether a next page exists. */
export function listFromHtml(html: string, page: number): { ids: string[]; hasNext: boolean } {
  const ids = [...new Set([...html.matchAll(/href="\/offers\/([a-z0-9-]+)"/g)].map((m) => m[1]!))];
  return { ids, hasNext: new RegExp(`[?&;]page=${page + 1}\\b`).test(html) };
}

/** The offer page: JSON-LD `Offer`, the details list and the bank links. */
export function detailFromHtml(id: string, html: string): AggregatorRaw | undefined {
  const $ = cheerio.load(html);
  type Ld = Record<string, unknown> & { "@type"?: string };
  const blocks: Ld[] = [];
  $('script[type="application/ld+json"]').each((_, s) => {
    try {
      blocks.push(JSON.parse($(s).text()) as Ld);
    } catch {
      // not JSON: skip
    }
  });
  const ld = blocks.find((x) => x["@type"] === "Offer");
  if (!ld || typeof ld.name !== "string") return undefined;
  const details: Record<string, string> = {};
  $("dl > div").each((_, div) => {
    const k = $(div).find("dt").first().text().trim();
    const v = $(div).find("dd").first().text().trim();
    if (k && v) details[k] = v;
  });
  const link = (label: string) =>
    $("a")
      .filter((_, a) => $(a).text().trim() === label)
      .first()
      .attr("href")
      ?.trim();
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const price = ld.priceSpecification as { description?: unknown } | undefined;
  const seller = ld.seller as { name?: unknown } | undefined;
  return {
    id,
    url: `${SITE}/offers/${id}`,
    name: ld.name.trim(),
    description: str(ld.description),
    category: str(ld.category),
    merchant: str(seller?.name),
    validFrom: str(ld.validFrom),
    validThrough: str(ld.validThrough),
    value: str(price?.description),
    image: str(ld.image),
    details,
    bankUrl: link("View at bank"),
    termsUrl: link("View terms"),
  };
}

/** Builds a fallback adapter for one bank: `bankId` is ours, `slug` is the aggregator's. */
export function aggregatorAdapter(bankId: string, slug: string, bankSite: string): BankAdapter {
  async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
    const ids: string[] = [];
    for (let page = 1; page <= 40; page++) {
      const { ids: found, hasNext } = listFromHtml(await ctx.http.getText(`${SITE}/?bank=${slug}&page=${page}`), page);
      const fresh = found.filter((i) => i.startsWith(`${slug}-`) && !ids.includes(i));
      ids.push(...fresh);
      if (!hasNext || fresh.length === 0) break;
    }
    ctx.log(`${ids.length} offers listed on ${VIA}`);
    const list = ctx.sample ? ids.slice(0, ctx.sample * 10) : ids;
    const out: AggregatorRaw[] = [];
    for (const id of list) {
      try {
        await new Promise((r) => setTimeout(r, PAGE_GAP_MS)); // the site answers 429 to quick runs
        const d = detailFromHtml(id, await ctx.http.getText(`${SITE}/offers/${id}`));
        if (d) out.push(d);
        else ctx.log(`no Offer data on ${id}`);
      } catch (e) {
        ctx.log(`offer ${id} failed: ${(e as Error).message}`);
      }
    }
    return out;
  }

  function toOffer(raw: AggregatorRaw): OfferDraft {
    const description = stripHtml(raw.description);
    const eligible = raw.details["Eligible cards"];
    const merchantName = stripHtml(raw.merchant ?? raw.details.Merchant ?? "") || stripHtml(raw.name);
    const text = `${raw.name}\n${description}`;
    const cards = parseCards(`${eligible ?? ""} ${description}`);
    const fromValue = parseOfferType(raw.value ?? "");
    const { offerType, value } = fromValue.offerType !== "other" ? fromValue : parseOfferType(text);
    const checked = raw.details["Last checked"];
    const sourceId = raw.id.slice(slug.length + 1) || raw.id;
    const bankLink = raw.bankUrl && /^https?:\/\//.test(raw.bankUrl) && new URL(raw.bankUrl).hostname.endsWith(bankSite) ? raw.bankUrl : undefined;

    return {
      id: `${bankId}-${sourceId}`,
      bankId,
      sourceId,
      merchantName,
      category: CATEGORY_NAMES[(raw.category ?? "").toLowerCase()] ?? parseCategory(`${merchantName} ${text}`),
      title: stripHtml(raw.name),
      description: checked ? `${description}\n(Read via ${VIA}; last checked there ${checked}.)` : description,
      offerType,
      value,
      capLkr: offerType === "installment" ? undefined : parseCapLkr(description),
      minSpendLkr: parseMinSpend(description),
      days: parseDays(description),
      cardKinds: cards.kinds,
      cardNetworks: cards.networks,
      cardTiers: cards.tiers,
      eligibilityText: eligible,
      location: raw.details.Location,
      validFrom: parseDate(raw.validFrom),
      validUntil: parseDate(raw.validThrough),
      imageUrl: raw.image,
      // The bank is the authority: link to its page when the aggregator gives one.
      sourceUrl: bankLink ?? raw.url,
      via: VIA,
    };
  }

  return {
    bankId,
    fetchRaw,
    toOffers(raw) {
      return raw.map((r) => toOffer(AggregatorRaw.parse(r)));
    },
  };
}

/** Sampath's own API returns no offers to us (needs-user); read them here until it does. */
export const sampathVia = aggregatorAdapter("sampath", "sampath", "sampath.lk");
/** Cargills posts offers as images and PDFs; the aggregator has them as text. */
export const cargillsVia = aggregatorAdapter("cargills", "cargills-bank", "cargillsbank.com");

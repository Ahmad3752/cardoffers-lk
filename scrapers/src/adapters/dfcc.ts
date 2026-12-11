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
import { z } from "zod";
import { findObjects, rscText } from "../lib/rsc";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// DFCC is a Next.js site: its offers live in the React Server Components payload of the
// Visa and Mastercard offer pages, as `card_offers_item` blocks. No API, no detail pages needed.
const BASE = "https://www.dfcc.lk";
const IMAGE_BASE = "https://properties.dfcc.lk/dfccweb/uploads/";
const PAGES = [
  { path: "/cards/credit-card-offers/visa-offers", network: "visa" },
  { path: "/cards/credit-card-offers/mastercard-offers", network: "mastercard" },
] as const;

const Localised = z.object({ en: z.string().nullish() }).nullish();

export const DfccRaw = z.object({
  page: z.string(),
  block: z.object({
    id: z.number(),
    content: z.object({
      offer_name: z.string(),
      discount: Localised,
      discription: Localised,
      short_description: Localised,
      linkpage: Localised,
      cardType: z.string().nullish(),
      category: z.string().nullish(),
      start_date: z.string().nullish(),
      expire_date: z.string().nullish(),
    }),
    medias: z.array(z.object({ uuid: z.string() })).optional(),
  }),
});
export type DfccRaw = z.infer<typeof DfccRaw>;

/** Pull the offer blocks out of one page's HTML, deduped by block id (the payload repeats them). */
export function blocksFromHtml(html: string): DfccRaw["block"][] {
  const seen = new Map<number, DfccRaw["block"]>();
  for (const obj of findObjects(rscText(html), '"type":"card_offers_item"')) {
    const parsed = DfccRaw.shape.block.safeParse(obj);
    if (parsed.success) seen.set(parsed.data.id, parsed.data);
  }
  return [...seen.values()];
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  const out: DfccRaw[] = [];
  for (const { path } of PAGES) {
    const html = await ctx.http.getText(BASE + path);
    const blocks = blocksFromHtml(html);
    ctx.log(`${path}: ${blocks.length} offers`);
    for (const block of blocks) out.push({ page: path, block });
  }
  // DFCC offers can appear on both pages; keep the first copy of each block id.
  const unique = [...new Map(out.map((r) => [r.block.id, r])).values()];
  return ctx.sample ? unique.slice(0, ctx.sample) : unique;
}

/** "2026-12-24T18:29:00.000Z" is 23:59 in Colombo: read it in Sri Lanka time. */
function colomboDate(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : toIsoDateColombo(d);
}

function toOffer(raw: DfccRaw, today: string): OfferDraft {
  const { block, page } = raw;
  const c = block.content;
  const name = stripHtml(c.offer_name);
  const description = stripHtml(c.discription?.en) || name;
  const period = stripHtml(c.short_description?.en);
  const headline = stripHtml(c.discount?.en);

  const { offerType, value } = parseOfferType(`${headline}\n${description}`);
  const cards = parseCards(description);
  const network = c.cardType?.toLowerCase();
  const networks = new Set(cards.networks);
  if (network === "visa" || network === "mastercard") networks.add(network);
  // These pages are the "Credit card offers" section.
  const kinds = new Set(cards.kinds);
  if ((c.category ?? "").toLowerCase().includes("credit")) kinds.add("credit");

  // Every description ends with the same eligibility sentence; the part before it is the headline.
  const lead = description.split(/\.?\s+Offer valid\b/i)[0]!.trim();
  const dated = parseValidity(period || description, today);
  const image = block.medias?.[0]?.uuid;

  return {
    id: `dfcc-${block.id}`,
    bankId: "dfcc",
    sourceId: String(block.id),
    merchantName: name,
    category: parseCategory(`${name} ${description}`),
    title: lead && lead.length <= 140 ? lead : `${headline || "Offer"} at ${name}`,
    description,
    offerType,
    value,
    capLkr: parseCapLkr(description),
    minSpendLkr: parseMinSpend(description),
    days: parseDays(`${period} ${description}`),
    cardKinds: [...kinds],
    cardNetworks: [...networks],
    cardTiers: cards.tiers,
    eligibilityText: description,
    validFrom: colomboDate(c.start_date) ?? dated.validFrom,
    validUntil: colomboDate(c.expire_date) ?? dated.validUntil,
    imageUrl: image ? IMAGE_BASE + image.split("/").map(encodeURIComponent).join("/") : undefined,
    sourceUrl: BASE + page,
  };
}

export const dfcc: BankAdapter = {
  bankId: "dfcc",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    return raw.map((r) => toOffer(DfccRaw.parse(r), today));
  },
};

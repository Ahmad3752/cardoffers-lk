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
import { z } from "zod";
import { browserGetHtml } from "../lib/browser";
import type { BankAdapter, FetchCtx, OfferDraft } from "./types";

// Pan Asia Bank: the site sits behind a Sucuri JavaScript challenge, so the page is loaded in
// a real Chrome (escalation step 2 in CLAUDE.md). The offers page carries every offer in an
// inline `arr_offers = [...]` array (category id, picture, badge, posted date, full text,
// credit/debit). There are no per-offer pages: every offer links to the offers page.
const OFFERS_URL = "https://www.pabcbank.com/card-offers/";

/** Filter-button ids on the offers page -> our category. Others fall back to the offer text. */
const CATEGORY_MAP: Record<string, Category | undefined> = {
  "4": "hotels",
  "8": "health",
  "9": "fashion",
  "10": "fashion",
  "12": "dining",
  "14": "automotive",
  "15": "online",
  "18": "supermarket",
};

export const PanAsiaRaw = z.object({
  cat: z.string(),
  img: z.string(),
  badge: z.string(),
  posted: z.string(),
  text: z.string(),
  cardTypes: z.array(z.string()),
});
export type PanAsiaRaw = z.infer<typeof PanAsiaRaw>;

const STR = String.raw`"((?:[^"\\]|\\.)*)"`;
const ENTRY = new RegExp(
  String.raw`\{\s*cat:\s*${STR},\s*img:\s*${STR},\s*text:\s*${STR},\s*date:\s*${STR},\s*backtext:\s*${STR},\s*offer_type:\s*\[([^\]]*)\]\s*\}`,
  "g",
);
const unescape = (s: string) => s.replace(/\\(.)/g, "$1");

/** Reads the inline `arr_offers` array as data (no script is run). */
export function offersFromHtml(html: string): PanAsiaRaw[] {
  const start = html.indexOf("arr_offers =");
  if (start < 0) return [];
  return [...html.slice(start).matchAll(ENTRY)].map((m) => ({
    cat: m[1]!,
    img: unescape(m[2]!),
    badge: unescape(m[3]!).trim(),
    posted: m[4]!,
    text: unescape(m[5]!).trim(),
    cardTypes: [...m[6]!.matchAll(/"([^"]+)"/g)].map((t) => t[1]!.toLowerCase()),
  }));
}

async function fetchRaw(ctx: FetchCtx): Promise<unknown[]> {
  // The page keeps loading trackers and never goes network-idle (60 s timeout on 13 Dec 2026),
  // so wait for the DOM and then for the inline offer list itself.
  const [html] = await browserGetHtml([OFFERS_URL], { waitUntil: "domcontentloaded", waitForText: "arr_offers =" });
  let offers = offersFromHtml(html!);
  ctx.log(`${offers.length} offers in the page's offer list`);
  if (offers.length === 0) throw new Error("no arr_offers list found on the offers page");
  if (ctx.sample) offers = offers.slice(0, ctx.sample * 10);
  return offers;
}

const SKIP_NAME = /^(?:Pan Asia|Christmas|New Year|Rs|LKR|Credit|Debit|Champion|BizClass|Privilege)\b/;
// Starts with a capital letter ("to 70% off" is not a name); dots inside are fine ("D.S.", "St.").
const NAME = String.raw`([A-Z][\w&'’.+-]*(?:\s+(?:[A-Z0-9][\w&'’.+-]*|and|&|of|by|de|la))*)`;
const NAMED = new RegExp(String.raw`\b(?:at|with|from|to)\s+(?:the\s+)?${NAME}`, "g");

/** The merchant named in the first sentence, else the picture's file name. */
export function merchantFrom(text: string, img: string): string {
  // A sentence ends after 2+ lowercase letters, so "D.S. Jayasinghe" and "St. Anthony's" stay whole.
  const first = text.split(/(?<=[a-z0-9)]{2}[.!?])\s/)[0] ?? text;
  for (const m of first.matchAll(NAMED)) {
    const name = m[1]!.replace(/\s+(?:and|&|of|by)$/i, "").replace(/[.]$/, "");
    if (!SKIP_NAME.test(name)) return name;
  }
  const file = decodeURIComponent(img.split("/").pop() ?? "")
    .replace(/\.(jpe?g|png|webp)$/i, "")
    .replace(/(jpe?g|png)$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  return file || "Pan Asia Bank offer";
}

function toOffer(raw: PanAsiaRaw, today: string, id: string): OfferDraft {
  const text = stripHtml(raw.text);
  const merchantName = merchantFrom(text, raw.img);
  const cards = parseCards(`${raw.cardTypes.join(" ")} ${text}`);
  // The badge has the value ("Up to 60% OFF"); text-only badges ("0% instalment plan") also parse.
  const fromBadge = parseOfferType(raw.badge);
  const { offerType, value } = fromBadge.offerType !== "other" ? fromBadge : parseOfferType(text);
  const validity = parseValidity(text, today);

  return {
    id: `pan-asia-${id}`,
    bankId: "pan-asia",
    sourceId: id,
    merchantName,
    category: CATEGORY_MAP[raw.cat] ?? parseCategory(`${merchantName} ${text}`),
    title: raw.badge ? `${raw.badge}: ${merchantName}` : merchantName,
    description: text,
    offerType,
    value,
    capLkr: offerType === "installment" ? undefined : parseCapLkr(text),
    minSpendLkr: parseMinSpend(text),
    days: parseDays(text),
    cardKinds: cards.kinds,
    cardNetworks: cards.networks,
    cardTiers: cards.tiers,
    eligibilityText: raw.cardTypes.join(", ") || undefined,
    validFrom: validity.validFrom,
    validUntil: validity.validUntil,
    imageUrl: raw.img,
    sourceUrl: OFFERS_URL,
  };
}

/** Stable id from the picture's file name; a repeated picture gets -2, -3, ... */
function ids(raws: PanAsiaRaw[]): string[] {
  const seen = new Map<string, number>();
  return raws.map((r) => {
    const base =
      (r.img.split("/").pop() ?? "offer")
        .replace(/\.[a-z]+$/i, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80) || "offer";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}

export const panAsia: BankAdapter = {
  bankId: "pan-asia",
  fetchRaw,
  toOffers(raw, now) {
    const today = toIsoDateColombo(now);
    const parsed = raw.map((r) => PanAsiaRaw.parse(r));
    const idList = ids(parsed);
    return parsed.map((r, i) => toOffer(r, today, idList[i]!));
  },
};

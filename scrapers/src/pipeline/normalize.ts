import { createHash } from "node:crypto";
import { classifyEligibility, Offer } from "@cardoffers/shared";
import type { OfferDraft } from "../adapters/types";

/** Hash of the offer's content, so unchanged offers only bump `lastSeen`. Key order independent. */
export function hashOffer(draft: OfferDraft): string {
  const sorted = Object.fromEntries(
    Object.entries(draft)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  return createHash("sha256").update(JSON.stringify(sorted)).digest("hex").slice(0, 32);
}

export interface Rejection {
  id: string;
  issues: string;
}

/**
 * Add hash + seen dates, validate with zod, drop duplicates by id (first wins).
 * `firstSeen` here is today; save.ts keeps the stored firstSeen for offers already in the DB.
 */
export function finalizeOffers(drafts: OfferDraft[], today: string): { offers: Offer[]; rejected: Rejection[] } {
  const offers: Offer[] = [];
  const rejected: Rejection[] = [];
  const seen = new Set<string>();
  for (const draft of drafts) {
    // Who the offer is for is derived once here, so every bank gets it and it is part of the hash.
    const withEligibility: OfferDraft = { ...draft, ...classifyEligibility(draft) };
    const parsed = Offer.safeParse({ ...withEligibility, rawHash: hashOffer(withEligibility), firstSeen: today, lastSeen: today });
    if (!parsed.success) {
      rejected.push({
        id: String((draft as { id?: unknown }).id ?? "?"),
        issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      continue;
    }
    if (seen.has(parsed.data.id)) continue;
    seen.add(parsed.data.id);
    offers.push(parsed.data);
  }
  return { offers, rejected };
}

import type { Offer } from "@cardoffers/shared";
import type { PoliteHttp } from "../lib/http";

export interface FetchCtx {
  http: PoliteHttp;
  log: (msg: string) => void;
  /**
   * Fixture capture: fetch only a small sample (adapter decides how, e.g. N per category)
   * instead of everything.
   */
  sample?: number;
}

/**
 * What an adapter maps each offer to. The pipeline adds `rawHash`, `firstSeen` and `lastSeen`
 * and validates the result against the `Offer` zod schema.
 */
export type OfferDraft = Omit<Offer, "rawHash" | "firstSeen" | "lastSeen">;

export interface BankAdapter {
  bankId: string;
  /** Network only: return raw records, saved as-is to .raw/ and fixtures/. */
  fetchRaw(ctx: FetchCtx): Promise<unknown[]>;
  /** Pure mapping, no network. */
  toOffers(raw: unknown[], now: Date): OfferDraft[];
}

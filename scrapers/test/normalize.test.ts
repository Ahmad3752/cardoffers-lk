import { describe, expect, it } from "vitest";
import type { OfferDraft } from "../src/adapters/types";
import { finalizeOffers, hashOffer } from "../src/pipeline/normalize";

const draft: OfferDraft = {
  id: "hnb-1",
  bankId: "hnb",
  sourceId: "1",
  merchantName: "Keells",
  category: "supermarket",
  title: "25% off",
  description: "25% off on total bill",
  offerType: "percent",
  value: 25,
  days: "all",
  cardKinds: ["credit"],
  cardNetworks: [],
  cardTiers: [],
  sourceUrl: "https://www.hnb.lk/personal/promotions/card-promotions",
};

describe("hashOffer", () => {
  it("ignores key order and undefined fields", () => {
    const reordered = Object.fromEntries(Object.entries(draft).reverse()) as OfferDraft;
    expect(hashOffer(reordered)).toBe(hashOffer(draft));
    expect(hashOffer({ ...draft, terms: undefined })).toBe(hashOffer(draft));
  });

  it("changes when content changes", () => {
    expect(hashOffer({ ...draft, value: 30 })).not.toBe(hashOffer(draft));
  });
});

describe("finalizeOffers", () => {
  it("adds hash and seen dates, and validates", () => {
    const { offers, rejected } = finalizeOffers([draft], "2026-12-11");
    expect(rejected).toEqual([]);
    expect(offers[0]).toMatchObject({ id: "hnb-1", firstSeen: "2026-12-11", lastSeen: "2026-12-11" });
    expect(offers[0]!.rawHash).toHaveLength(32);
  });

  it("rejects invalid offers with readable issues", () => {
    const { offers, rejected } = finalizeOffers([{ ...draft, sourceUrl: "not a url" }], "2026-12-11");
    expect(offers).toEqual([]);
    expect(rejected[0]).toMatchObject({ id: "hnb-1", issues: expect.stringContaining("sourceUrl") });
  });

  it("drops duplicate ids, keeping the first", () => {
    const { offers } = finalizeOffers([draft, { ...draft, value: 30 }], "2026-12-11");
    expect(offers).toHaveLength(1);
    expect(offers[0]!.value).toBe(25);
  });
});

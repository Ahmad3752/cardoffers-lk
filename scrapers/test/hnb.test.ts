import { describe, expect, it } from "vitest";
import { hnb, merchantFrom, splitSections } from "../src/adapters/hnb";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("hnb");
const drafts = hnb.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byId = (id: string) => offers.find((o) => o.sourceId === id)!;

describe("hnb adapter (fixture)", () => {
  it("maps every fixture record and zod accepts all of them", () => {
    expect(raw.length).toBeGreaterThan(20);
    expect(offers).toHaveLength(raw.length);
    expect(rejected).toEqual([]);
  });

  it("maps a dining offer: Taj Samudra 25% off", () => {
    const o = byId("69");
    expect(o.id).toBe("hnb-69");
    expect(o.merchantName).toBe("Taj Samudra");
    expect(o.category).toBe("dining");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(25);
    expect(o.capLkr).toBe(10000);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validUntil).toBe("2026-12-20");
    expect(o.sourceUrl).toMatch(/^https:\/\/www\.hnb\.lk\//);
  });

  it("prefers the discount over an installment plan in the same headline (Ashadi Jewellers)", () => {
    const o = byId("3360");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(50);
    expect(o.category).toBe("fashion");
    expect(o.minSpendLkr).toBe(10000);
    expect(o.validFrom).toBe("2026-03-27");
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("maps installment offers without a discount cap", () => {
    const o = byId("3573");
    expect(o.offerType).toBe("installment");
    expect(o.value).toBe(12);
    expect(o.capLkr).toBeUndefined();
  });

  it("keeps credit + debit when eligibility names both", () => {
    expect(byId("2425").cardKinds.sort()).toEqual(["credit", "debit"]);
  });

  it("refines HNB's broad Lifestyle bucket from the offer text", () => {
    expect(byId("4315").category).toBe("electronics"); // Softlogic Stores
  });

  it("builds image URLs on assets.hnb.lk and strips HTML everywhere", () => {
    for (const o of offers) {
      if (o.imageUrl) expect(o.imageUrl).toMatch(/^https:\/\/assets\.hnb\.lk\/atdi\//);
      expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
      expect(o.terms ?? "").not.toMatch(/<[a-z/][^>]*>/i);
    }
  });

  it("is pure: same input gives the same hashes", () => {
    const again = finalizeOffers(hnb.toOffers(raw, new Date()), "2026-12-11").offers;
    expect(again.map((o) => o.rawHash)).toEqual(offers.map((o) => o.rawHash));
  });
});

describe("splitSections", () => {
  it("splits HNB's labelled content", () => {
    const s = splitSections(
      "Merchant: Taj Samudra\nOffer:\n25% off on buffet\nPeriod: 20th December 2026\nEligibility: HNB Credit Cards\nContact No: 0112446622\nLocation: Colombo 03\nSpecial Terms & Conditions:\n- Max discount Rs. 10,000",
    );
    expect(s.offer).toBe("25% off on buffet");
    expect(s.eligibility).toBe("HNB Credit Cards");
    expect(s.location).toBe("Colombo 03");
    expect(s.terms).toBe("Special Terms & Conditions:\n- Max discount Rs. 10,000");
  });

  it("falls back to the intro when there is no Offer label", () => {
    expect(splitSections("20% off on all rooms").offer).toBe("20% off on all rooms");
  });
});

describe("merchantFrom", () => {
  it("keeps real merchant names, minus HNB's 'New' suffix", () => {
    expect(merchantFrom("Pizza Hut New", "50% off")).toBe("Pizza Hut");
    expect(merchantFrom("Keells", "25% off")).toBe("Keells");
  });

  it("replaces HNB logo labels with the 'at X' part of the title", () => {
    expect(merchantFrom("HNB CC logo", "Up to 12 months 0% installments at Classic Travels")).toBe("Classic Travels");
  });
});

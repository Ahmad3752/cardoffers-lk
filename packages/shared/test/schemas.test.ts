import { describe, expect, it } from "vitest";
import { Bank, Offer } from "../src/schemas";

const validOffer = {
  id: "sampath-3954",
  bankId: "sampath",
  sourceId: "3954",
  merchantName: "Cinnamon Bey Beruwala",
  category: "hotels",
  title: "20% off room bookings",
  description: "20% Discount on Double & Triple room bookings",
  offerType: "percent",
  value: 20,
  days: "all",
  cardKinds: ["credit"],
  cardNetworks: ["visa"],
  cardTiers: [],
  validUntil: "2026-12-31",
  sourceUrl: "https://www.sampath.lk/sampath-cards/credit-card-offer?firstTab=hotels",
  firstSeen: "2026-12-11",
  lastSeen: "2026-12-11",
  rawHash: "abc123",
};

describe("schemas", () => {
  it("accepts a valid offer", () => {
    expect(Offer.safeParse(validOffer).success).toBe(true);
  });

  it("accepts a day list instead of 'all'", () => {
    expect(Offer.safeParse({ ...validOffer, days: ["fri", "sat"] }).success).toBe(true);
  });

  it("rejects a non-ISO validUntil", () => {
    expect(Offer.safeParse({ ...validOffer, validUntil: "31/12/2026" }).success).toBe(false);
  });

  it("rejects an unknown category", () => {
    expect(Offer.safeParse({ ...validOffer, category: "groceries" }).success).toBe(false);
  });

  it("rejects fractional LKR amounts", () => {
    expect(Offer.safeParse({ ...validOffer, capLkr: 2500.5 }).success).toBe(false);
  });

  it("validates a bank", () => {
    expect(
      Bank.safeParse({ id: "hnb", name: "Hatton National Bank", shortName: "HNB", websiteUrl: "https://www.hnb.lk" })
        .success,
    ).toBe(true);
  });
});

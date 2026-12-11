import { describe, expect, it } from "vitest";
import { parseCards } from "../src/normalize/cards";

describe("parseCards", () => {
  it.each([
    [
      "Visa Infinite",
      { kinds: [], networks: ["visa"], tiers: ["infinite"] },
    ],
    [
      "Platinum Mastercard credit",
      { kinds: ["credit"], networks: ["mastercard"], tiers: ["platinum"] },
    ],
    [
      "Valid for all Sampath Bank Credit &amp; Debit Cards",
      { kinds: ["credit", "debit"], networks: [], tiers: [] },
    ],
    [
      "Sampath Visa Signature, Visa Infinite & World Mastercard Credit Cards",
      { kinds: ["credit"], networks: ["visa", "mastercard"], tiers: ["signature", "infinite", "world"] },
    ],
    [
      "HNB American Express Gold and Platinum credit cards",
      { kinds: ["credit"], networks: ["amex"], tiers: ["gold", "platinum"] },
    ],
    [
      "UnionPay Classic debit cards",
      { kinds: ["debit"], networks: ["unionpay"], tiers: ["classic"] },
    ],
    [
      "Corporate credit cards excluded",
      { kinds: [], networks: [], tiers: [] }, // an exclusion, not an eligibility
    ],
    [
      "Mastercard World Elite and JCB Premium cards",
      { kinds: [], networks: ["mastercard", "jcb"], tiers: ["world-elite", "premium"] },
    ],
  ] as const)("%s", (input, expected) => {
    expect(parseCards(input)).toEqual(expected);
  });

  it("does not treat 'visa services' or 'around the world' as card info", () => {
    expect(parseCards("Free visa services for travel around the world")).toEqual({
      kinds: [],
      networks: [],
      tiers: [],
    });
  });

  it("returns empty arrays for empty input", () => {
    expect(parseCards(undefined)).toEqual({ kinds: [], networks: [], tiers: [] });
  });
});

import { cardMatchesOffer, classifyEligibility, stripExclusions } from "../src/normalize/cards";

/** Real eligibility sentences from HNB, DFCC, Seylan, NDB, BOC and NSB, with what we expect of them. */
describe("eligibility from real bank text", () => {
  it.each([
    ["All HNB Credit Cards (except Corporate, Business and Fuel Cards)", { kinds: ["credit"], networks: [], tiers: [] }],
    ["HNB Credit Cardholders (Except Corporate, Business and Fuel Cards)", { kinds: ["credit"], networks: [], tiers: [] }],
    ["All HNB Credit &#x2F; Debit Cards", { kinds: ["credit", "debit"], networks: [], tiers: [] }],
    ["All HNB Debit Cards", { kinds: ["debit"], networks: [], tiers: [] }],
    [
      "Offer valid on DFCC Visa Credit Cards and Standard Chartered Visa Credit Cards now serviced by DFCC Bank",
      { kinds: ["credit"], networks: ["visa"], tiers: [] },
    ],
    [
      "Offer valid only for Seylan Visa Gold, Platinum, Mastercard Titanium Credit & Debit Card Cardholders.",
      { kinds: ["credit", "debit"], networks: ["visa", "mastercard"], tiers: ["gold", "titanium", "platinum"] },
    ],
    [
      "Platinum, Signature and Infinite Credit cards",
      { kinds: ["credit"], networks: [], tiers: ["platinum", "signature", "infinite"] },
    ],
    ["Up to 25% off for BOC Credit & Debit Cardholders", { kinds: ["credit", "debit"], networks: [], tiers: [] }],
    ["Exclusively for NSB Mastercard Debit cards", { kinds: ["debit"], networks: ["mastercard"], tiers: [] }],
    ["25% savings with American Express and Mastercard Credit Cards", { kinds: ["credit"], networks: ["mastercard", "amex"], tiers: [] }],
  ] as const)("%s", (input, expected) => {
    expect(parseCards(input)).toEqual(expected);
  });
});

describe("stripExclusions", () => {
  const strip = (s: string) => stripExclusions(s).replace(/\s+/g, " ").trim();
  it("removes parenthetical and trailing exclusions but keeps the eligible cards", () => {
    expect(strip("all credit cards (except corporate and fuel cards)")).toBe("all credit cards");
    expect(strip("all cards excluding corporate cards.")).toMatch(/^all cards\b/);
    expect(strip("all cards excluding corporate cards.")).not.toContain("corporate");
    expect(strip("visa platinum. corporate cards are excluded")).toContain("visa platinum");
    expect(strip("visa platinum. corporate cards are excluded")).not.toContain("corporate");
  });
});

describe("classifyEligibility", () => {
  const f = (cardKinds: ("credit" | "debit")[], cardNetworks: any[] = [], cardTiers: any[] = []) =>
    classifyEligibility({ cardKinds, cardNetworks, cardTiers });

  it("credit only, debit only and both", () => {
    expect(f(["credit"])).toEqual({ appliesTo: "all-credit", eligibilityUncertain: false });
    expect(f(["debit"])).toEqual({ appliesTo: "all-debit", eligibilityUncertain: false });
    expect(f(["credit", "debit"])).toEqual({ appliesTo: "all-cards", eligibilityUncertain: false });
  });

  it("named tiers or networks make it specific", () => {
    expect(f(["credit"], ["visa"])).toEqual({ appliesTo: "specific", eligibilityUncertain: false });
    expect(f([], [], ["platinum", "infinite"])).toEqual({ appliesTo: "specific", eligibilityUncertain: false });
  });

  it("says nothing -> every card, flagged uncertain", () => {
    expect(f([])).toEqual({ appliesTo: "all-cards", eligibilityUncertain: true });
  });
});

describe("cardMatchesOffer", () => {
  const visaGoldCredit = { kind: "credit", network: "visa", tier: "gold" } as const;
  const mcDebit = { kind: "debit", network: "mastercard", tier: "classic" } as const;
  const offer = (cardKinds: any[], cardNetworks: any[] = [], cardTiers: any[] = []) => ({ cardKinds, cardNetworks, cardTiers });

  it("credit-only offers skip debit cards and the reverse", () => {
    expect(cardMatchesOffer(visaGoldCredit, offer(["credit"]))).toBe(true);
    expect(cardMatchesOffer(mcDebit, offer(["credit"]))).toBe(false);
    expect(cardMatchesOffer(mcDebit, offer(["debit"]))).toBe(true);
  });

  it("checks network and tier when the offer names them", () => {
    expect(cardMatchesOffer(visaGoldCredit, offer(["credit"], ["visa"], ["gold", "platinum"]))).toBe(true);
    expect(cardMatchesOffer(visaGoldCredit, offer(["credit"], ["mastercard"]))).toBe(false);
    expect(cardMatchesOffer(visaGoldCredit, offer(["credit"], [], ["platinum"]))).toBe(false);
  });

  it("an offer that names no kind fits every card of the bank, prepaid included", () => {
    expect(cardMatchesOffer(visaGoldCredit, offer([]))).toBe(true);
    expect(cardMatchesOffer({ kind: "prepaid" }, offer([]))).toBe(true);
    expect(cardMatchesOffer({ kind: "prepaid" }, offer(["credit"]))).toBe(false);
  });
});

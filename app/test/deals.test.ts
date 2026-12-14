import { describe, expect, it } from "vitest";
import {
  type Deal,
  dealScore,
  formatCards,
  formatDays,
  formatExpiry,
  groupByMerchant,
  headline,
  isUpTo,
  merchantKey,
  sortGroups,
  tagText,
} from "../lib/deals";

const deal = (over: Partial<Deal>): Deal => ({
  id: "hnb-1",
  bankId: "hnb",
  merchantName: "Keells",
  category: "supermarket",
  title: "25% off",
  offerType: "percent",
  value: 25,
  capLkr: null,
  minSpendLkr: null,
  days: "all",
  cardKinds: ["credit"],
  cardNetworks: [],
  cardTiers: [],
  validFrom: null,
  validUntil: "2026-12-31",
  imageUrl: null,
  sourceUrl: "https://www.hnb.lk/",
  ...over,
});

describe("merchantKey", () => {
  it("groups company-suffix and case variants", () => {
    expect(merchantKey("Taj Samudra (Pvt) Ltd.")).toBe(merchantKey("TAJ SAMUDRA"));
    expect(merchantKey("Serendip Gems International (Pvt) Ltd")).toBe("serendip gems international");
  });
});

describe("groupByMerchant", () => {
  it("puts one row per merchant with the best deal first", () => {
    const groups = groupByMerchant([
      deal({ id: "a", merchantName: "Keells", value: 10 }),
      deal({ id: "b", merchantName: "KEELLS", bankId: "sampath", value: 25 }),
      deal({ id: "c", merchantName: "Pizza Hut", value: 50 }),
    ]);
    expect(groups.map((g) => g.name)).toEqual(["Pizza Hut", "KEELLS"]);
    expect(groups[1]!.best.id).toBe("b");
    expect(groups[1]!.others.map((d) => d.id)).toEqual(["a"]);
  });

  it("ranks installment plans below real discounts", () => {
    expect(dealScore({ offerType: "installment", value: 24 })).toBeLessThan(dealScore({ offerType: "percent", value: 5 }));
  });
});

describe("headline", () => {
  it.each([
    [{ offerType: "percent", value: 20 }, { figure: "20%", unit: "off" }],
    [{ offerType: "fixed", value: 5000 }, { figure: "5,000", unit: "rupees off" }],
    [{ offerType: "installment", value: 12 }, { figure: "0%", unit: "12 months" }],
    [{ offerType: "bogo", value: null }, { figure: "1+1", unit: "free" }],
    [{ offerType: "other", value: null }, { figure: "Deal", unit: "" }],
  ])("%j", (input, expected) => {
    expect(headline(input)).toEqual(expected);
  });
});

describe("isUpTo", () => {
  it("flags 'up to N%' headlines", () => {
    expect(isUpTo("Up to 70% off on selected spare parts")).toBe(true);
    expect(isUpTo("Upto 50% off")).toBe(true);
    expect(isUpTo("25% off on dine-in")).toBe(false);
    expect(isUpTo("Up to 12 months 0% installments")).toBe(false);
  });
});

describe("formatDays", () => {
  it("names weekends, weekdays and day lists; every day says nothing", () => {
    expect(formatDays("all")).toBeUndefined();
    expect(formatDays(["sat", "sun"])).toBe("Weekends only");
    expect(formatDays(["mon", "tue", "wed", "thu", "fri"])).toBe("Weekdays only");
    expect(formatDays(["fri"])).toBe("Fri only");
  });
});

describe("formatCards", () => {
  it("says so when the bank did not state which cards", () => {
    expect(formatCards({ cardKinds: [], cardNetworks: [], cardTiers: [], eligibilityUncertain: true })).toBe("Cards not stated by the bank");
  });

  it("describes card kinds, networks and tiers", () => {
    expect(formatCards(deal({ cardKinds: ["credit"] }))).toBe("Credit cards");
    expect(formatCards(deal({ cardKinds: [] }))).toBe("Credit & debit cards");
    expect(formatCards(deal({ cardKinds: ["credit"], cardNetworks: ["visa"], cardTiers: ["platinum"] }))).toBe(
      "Credit cards, Visa Platinum",
    );
  });
});

describe("formatExpiry", () => {
  it("counts down the last week and labels open-ended offers", () => {
    expect(formatExpiry("2026-12-11", "2026-12-11")).toEqual({ text: "Ends today", soon: true });
    expect(formatExpiry("2026-12-12", "2026-12-11")).toEqual({ text: "Ends tomorrow", soon: true });
    expect(formatExpiry("2026-12-16", "2026-12-11")).toEqual({ text: "Ends in 5 days", soon: true });
    expect(formatExpiry("2026-12-31", "2026-12-11")).toEqual({ text: "Until 31 Dec", soon: false });
    expect(formatExpiry("2027-03-31", "2026-12-11")).toEqual({ text: "Until 31 Mar 2027", soon: false });
    expect(formatExpiry(null, "2026-12-11")).toEqual({ text: "No end date stated", soon: false });
  });
});

describe("tagText", () => {
  it("writes the short green tag for each kind of deal", () => {
    expect(tagText(deal({}))).toBe("25% OFF");
    expect(tagText(deal({ title: "Up to 70% off spare parts", value: 70 }))).toBe("Up to 70% OFF");
    expect(tagText(deal({ offerType: "fixed", value: 5000 }))).toBe("Rs 5,000 OFF");
    expect(tagText(deal({ offerType: "cashback", value: 10 }))).toBe("10% CASHBACK");
    expect(tagText(deal({ offerType: "bogo", value: null }))).toBe("1+1 FREE");
    expect(tagText(deal({ offerType: "installment", value: 12 }))).toBe("0% for 12 mo");
    expect(tagText(deal({ offerType: "other", value: null }))).toBe("DEAL");
  });
});

describe("sortGroups", () => {
  const groups = groupByMerchant([
    deal({ id: "a", merchantName: "Zest", value: 40, validUntil: "2026-12-31" }),
    deal({ id: "b", merchantName: "apple", value: 10, validUntil: null }),
    deal({ id: "c", merchantName: "Mango", value: 20, validUntil: "2027-01-31" }),
    deal({ id: "d", bankId: "boc", merchantName: "Mango", value: 15, validUntil: "2026-12-20" }),
  ]);

  it("keeps best deal first by default", () => {
    expect(sortGroups(groups, "best").map((g) => g.name)).toEqual(["Zest", "Mango", "apple"]);
  });

  it("orders by the earliest end date in the group, no end date last", () => {
    expect(sortGroups(groups, "ending").map((g) => g.name)).toEqual(["Mango", "Zest", "apple"]);
  });

  it("orders by name, ignoring case", () => {
    expect(sortGroups(groups, "name").map((g) => g.name)).toEqual(["apple", "Mango", "Zest"]);
  });
});

import { describe, expect, it } from "vitest";
import { dedupe, epochToDate, SampathRaw, sampath } from "../src/adapters/sampath";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("sampath");
const { offers, rejected } = finalizeOffers(sampath.toOffers(raw, new Date("2026-12-13T06:00:00Z")), "2026-12-13");
const byId = (id: string) => offers.find((o) => o.sourceId === id)!;

describe("sampath adapter (fixture)", () => {
  it("maps every unique record and zod accepts all of them", () => {
    expect(raw).toHaveLength(45);
    expect(offers).toHaveLength(33); // the same plan is posted once per category tab
    expect(rejected).toEqual([]);
  });

  it("maps a hotel offer with dates from the API's timestamps (Cinnamon Bey)", () => {
    const o = byId("3954");
    expect(o.id).toBe("sampath-3954");
    expect(o.merchantName).toBe("Cinnamon Bey Beruwala");
    expect(o.category).toBe("hotels");
    expect(o.value).toBe(20);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.cardNetworks).toEqual(expect.arrayContaining(["visa", "mastercard", "amex"]));
    expect(o.validFrom).toBe("2026-12-10");
    expect(o.validUntil).toBe("2026-12-16");
    expect(o.sourceUrl).toBe("https://www.sampath.lk/sampath-cards/credit-card-offer?firstTab=hotels");
    expect(o.via).toBeUndefined();
  });

  it("maps an online offer for credit and debit with its cap (Daraz)", () => {
    const o = byId("3948");
    expect(o.category).toBe("online");
    expect(o.value).toBe(12);
    expect(o.capLkr).toBe(1500);
    expect(o.cardKinds).toEqual(["credit", "debit"]);
  });

  it("keeps one copy of the 24-month plan, as a general instalment offer", () => {
    const plans = offers.filter((o) => o.merchantName.startsWith("24 Months 0% interest"));
    expect(plans).toHaveLength(1);
    expect(plans[0]!.offerType).toBe("installment");
    expect(plans[0]!.value).toBe(24);
    expect(plans[0]!.category).toBe("other");
    expect(plans[0]!.capLkr).toBeUndefined();
  });

  it("strips HTML", () => {
    for (const o of offers) {
      expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
      expect(o.terms ?? "").not.toMatch(/<[a-z/][^>]*>/i);
    }
  });
});

describe("sampath parsing", () => {
  it("turns epoch milliseconds into Colombo dates", () => {
    expect(epochToDate("1797445740000")).toBe("2026-12-16"); // 18:29 UTC = 23:59 in Colombo
    expect(epochToDate(null)).toBeUndefined();
    expect(epochToDate("")).toBeUndefined();
  });

  it("dedupes copies and keeps the lowest id with all its tabs", () => {
    const r = (id: number, category: string) => SampathRaw.parse({ id, company_name: "Plan ", description: "d", category, expire_on: "1" });
    expect(dedupe([r(5, "dining"), r(3, "hotels"), r(9, "online")])).toEqual([
      { raw: r(3, "hotels"), tabs: ["dining", "hotels", "online"] },
    ]);
  });
});

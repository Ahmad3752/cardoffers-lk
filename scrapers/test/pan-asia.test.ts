import { describe, expect, it } from "vitest";
import { merchantFrom, offersFromHtml, panAsia } from "../src/adapters/pan-asia";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("pan-asia");
const drafts = panAsia.toOffers(raw, new Date("2026-12-13T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-13");
const byMerchant = (name: string) => offers.find((o) => o.merchantName === name)!;

describe("pan asia adapter (fixture)", () => {
  it("maps every record, zod accepts all, ids are unique", () => {
    expect(raw).toHaveLength(159);
    expect(offers).toHaveLength(159);
    expect(rejected).toEqual([]);
    expect(new Set(offers.map((o) => o.id)).size).toBe(159);
  });

  it("maps an online credit card offer with a minimum spend (Daraz 12.12)", () => {
    const o = offers.find((x) => x.merchantName.startsWith("Daraz"))!;
    expect(o.category).toBe("online");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(12);
    expect(o.minSpendLkr).toBe(5000);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validUntil).toBe("2026-12-20");
    expect(o.sourceUrl).toBe("https://www.pabcbank.com/card-offers/");
  });

  it("reads 'from <merchant>' as a name, not a start date, and keeps the cap (Junior Warehouse)", () => {
    const o = byMerchant("Junior Warehouse");
    expect(o.value).toBe(20);
    expect(o.capLkr).toBe(5000);
    expect(o.cardKinds).toEqual(["credit", "debit"]);
    expect(o.validFrom).toBeUndefined();
    expect(o.validUntil).toBe("2026-12-15");
  });

  it("maps a debit-only hotel offer (Club Kurumba)", () => {
    const o = byMerchant("Club Kurumba");
    expect(o.category).toBe("hotels");
    expect(o.cardKinds).toEqual(["debit"]);
    expect(o.validUntil).toBe("2027-04-30");
  });

  it("strips HTML", () => {
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
  });
});

describe("pan asia parsing", () => {
  it("reads the inline offers array as data", () => {
    const html = `<script> var arr_offers = [
      { cat: "4", img: "https://x/Club-Kurumba.jpg", text: "20% OFF", date: "04-12-2026", backtext: "Say \\"hi\\" at Club Kurumba.",offer_type:["Debit card"] },
      { cat: "16", img: "https://x/b.jpg", text: "", date: "", backtext: "x",offer_type:[""] }]</script>`;
    expect(offersFromHtml(html)).toEqual([
      { cat: "4", img: "https://x/Club-Kurumba.jpg", badge: "20% OFF", posted: "04-12-2026", text: 'Say "hi" at Club Kurumba.', cardTypes: ["debit card"] },
      { cat: "16", img: "https://x/b.jpg", badge: "", posted: "", text: "x", cardTypes: [] },
    ]);
  });

  it("names the merchant from the first sentence, else the picture", () => {
    expect(merchantFrom("Comfort at D.S. Jayasinghe Opticians. Enjoy 20% off.", "")).toBe("D.S. Jayasinghe Opticians");
    expect(merchantFrom("Drive into Christmas with up to 70% off at Toyota Lanka on tyres.", "")).toBe("Toyota Lanka");
    expect(merchantFrom("Enjoy 10% off this season.", "https://x/Arpico-furniture.jpg")).toBe("Arpico furniture");
  });
});

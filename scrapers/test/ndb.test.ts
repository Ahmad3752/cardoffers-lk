import { describe, expect, it } from "vitest";
import { detailFromHtml, listFromHtml, ndb } from "../src/adapters/ndb";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("ndb");
const drafts = ndb.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byId = (id: string) => offers.find((o) => o.sourceId === id)!;

describe("ndb adapter (fixture)", () => {
  it("maps every record and zod accepts all of them", () => {
    expect(raw).toHaveLength(198);
    expect(offers).toHaveLength(198);
    expect(rejected).toEqual([]);
  });

  it("maps a hotel offer: Pigeon Island Beach Resort 25%, credit, 15 Oct to 15 Dec", () => {
    const o = byId("10606");
    expect(o.id).toBe("ndb-10606");
    expect(o.merchantName).toBe("Pigeon Island Beach Resort");
    expect(o.category).toBe("hotels");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(25);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validFrom).toBe("2026-10-15");
    expect(o.validUntil).toBe("2026-12-15");
    expect(o.location).toBe("Trincomalee");
    expect(o.sourceUrl).toBe("https://www.ndbbank.com/cards/card-offers/offer-details/10606");
  });

  it("reads minimum bill and maximum discount from the special conditions (Glomark)", () => {
    const o = byId("105");
    expect(o.category).toBe("supermarket");
    expect(o.value).toBe(20);
    expect(o.minSpendLkr).toBe(7500);
    expect(o.capLkr).toBe(4000);
    expect(o.validUntil).toBe("2026-12-20"); // the detail page says "6th & 20th December 2026", fresher than the list card
  });

  it("does not read an installment plan's 'Maximum LKR 1 mn' as a discount cap (ACCA)", () => {
    const o = byId("10631");
    expect(o.offerType).toBe("installment");
    expect(o.value).toBe(36);
    expect(o.capLkr).toBeUndefined();
    expect(o.minSpendLkr).toBe(25000);
  });

  it("strips HTML and keeps a picture for most offers", () => {
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
    expect(offers.filter((o) => o.imageUrl).length).toBeGreaterThan(150);
  });
});

describe("html helpers", () => {
  it("listFromHtml reads one card per offer id and ignores duplicates", () => {
    const card = `<div><a href="/cards/card-offers/offer-details/105" title="View Offer Details"><div class="card">
      <img src="https://img/banner.webp"><img src=" https://img/logo.jfif">
      <h5 class="card-title ndbcolor">20% Savings on total bill above Rs.7,500</h5>
      <p class="card-title">Softlogic Glomark</p><p class="text-muted py-1"> Credit Cards </p>
      <p class="offer-date py-2 mb-0"><i></i> &nbsp; Until 30th September 2028 </p></div></a></div>`;
    const items = listFromHtml(card + card);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "105",
      headline: "20% Savings on total bill above Rs.7,500",
      merchant: "Softlogic Glomark",
      typeText: "Credit Cards",
      logo: "https://img/logo.jfif",
    });
  });

  it("detailFromHtml reads the category, validity, conditions and address", () => {
    const html = `<main><ol class="breadcrumb"><li class="breadcrumb-item active"> Supermarkets </li></ol>
      <p>Offer valid period : 6th &amp; 20th December 2026</p><p><strong>Type:</strong> Credit Cards</p>
      <h5 class="mt-3">Special Conditions</h5><div><p>Minimum Bill - Rs.7,500</p><p>Maximum Discount - Rs.4,000</p></div>
      <div><span>Address</span></div><div>All Outlets</div></main>`;
    expect(detailFromHtml(html)).toMatchObject({
      category: "Supermarkets",
      validText: "6th & 20th December 2026",
      conditions: "Minimum Bill - Rs.7,500\nMaximum Discount - Rs.4,000",
    });
  });
});

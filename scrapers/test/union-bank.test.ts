import { describe, expect, it } from "vitest";
import { cardsFromHtml, categoryUrls, detailFromHtml, unionBank } from "../src/adapters/union-bank";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("union-bank");
const drafts = unionBank.toOffers(raw, new Date("2026-12-13T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-13");
const bySlug = (slug: string) => offers.find((o) => o.sourceId === slug)!;

describe("union bank adapter (fixture)", () => {
  it("maps every record and zod accepts all of them", () => {
    expect(raw).toHaveLength(66);
    expect(offers).toHaveLength(66);
    expect(rejected).toEqual([]);
  });

  it("maps a two-day fashion offer with a cap for credit and debit (Brands Warehouse)", () => {
    const o = bySlug("brands-warehouse");
    expect(o.merchantName).toBe("Brands Warehouse");
    expect(o.category).toBe("fashion");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(30);
    expect(o.capLkr).toBe(10500);
    expect(o.cardKinds).toEqual(["credit", "debit"]);
    expect(o.validUntil).toBe("2026-12-13");
    expect(o.sourceUrl).toBe("https://www.unionb.com/offer/brands-warehouse/");
  });

  it("files a resort listed under leisure as a hotel (Wattura Resort & Spa)", () => {
    const o = bySlug("wattura-resort-spa");
    expect(o.category).toBe("hotels");
    expect(o.value).toBe(50);
    expect(o.validFrom).toBe("2026-12-10");
    expect(o.validUntil).toBe("2026-12-14");
  });

  it("keeps the offer pages' key points and terms as text", () => {
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
    expect(offers.filter((o) => o.terms).length).toBe(39); // the rest have key points only
  });
});

describe("union bank parsing", () => {
  it("finds category pages, cards with the next page, and offer page points", () => {
    expect(
      categoryUrls(`<a href="https://www.unionb.com/offer-category/dining/">D</a><a href="/offer-category/dining/">D</a>
        <a href="https://www.unionb.com/offer-category/">all</a>`),
    ).toEqual(["https://www.unionb.com/offer-category/dining/"]);

    const { cards, next } = cardsFromHtml(`
      <div class="single-offer"><div class="merchant-logo-wrap"><img src="https://x/logo.png"></div>
        <div class="offer-content"><a class="offer-btn-wrap" href="https://www.unionb.com/offer/saffans/">
          <h3>Saffans</h3><span class="offer-val"> 30% Off </span><p>12th &amp; 13th December 2026</p></a></div></div>
      <a class="next page-numbers" href="https://www.unionb.com/offer-category/shopping/page/2/">Next</a>`);
    expect(cards).toEqual([
      { url: "https://www.unionb.com/offer/saffans/", name: "Saffans", badge: "30% Off", dateText: "12th & 13th December 2026", image: "https://x/logo.png" },
    ]);
    expect(next).toBe("https://www.unionb.com/offer-category/shopping/page/2/");

    expect(
      detailFromHtml(`<div class="single-offer-description"><ul><li>30% off</li><li>● Max Rs. 5,000</li></ul></div>
        <div class="termsnconditions"><ul><li>Term one.</li><li>Term two.</li></ul></div>`),
    ).toEqual({ points: ["30% off", "Max Rs. 5,000"], terms: "Term one.\nTerm two." });
  });
});

import { describe, expect, it } from "vitest";
import { commercialBank, detailFromHtml, listFromHtml, merchantFromTitle } from "../src/adapters/commercial-bank";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("commercial-bank");
const drafts = commercialBank.toOffers(raw, new Date("2026-12-13T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-13");
const byUrl = (part: string) => offers.find((o) => o.sourceUrl.includes(part))!;

describe("commercial bank adapter (fixture)", () => {
  it("maps every record and zod accepts all of them", () => {
    expect(raw).toHaveLength(118);
    expect(offers).toHaveLength(118);
    expect(rejected).toEqual([]);
  });

  it("maps a dining offer with its minimum bill and cap (Ceylon Isle Harvest)", () => {
    const o = byUrl("ceylon-isle-harvest");
    expect(o.bankId).toBe("commercial-bank");
    expect(o.merchantName).toBe("Ceylon Isle Harvest");
    expect(o.category).toBe("dining");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(20);
    expect(o.minSpendLkr).toBe(2000);
    expect(o.capLkr).toBe(8000);
    expect(o.cardKinds).toEqual(["credit", "debit"]);
    expect(o.appliesTo).toBe("all-cards");
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("reads 'till December 2026' as the month's end (Hemas eStore)", () => {
    const o = byUrl("hemas-estore");
    expect(o.merchantName).toBe("Hemas eStore");
    expect(o.category).toBe("online");
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("keeps an offer whose detail page was not fetched, from its list card (Sri Lankan Airlines)", () => {
    const o = byUrl("sri-lankan-airlines");
    expect(o.merchantName).toBe("Sri Lankan Airlines");
    expect(o.category).toBe("travel");
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validUntil).toBe("2026-12-31");
    expect(o.terms).toBeUndefined();
  });

  it("links back to the bank and strips HTML", () => {
    for (const o of offers) {
      expect(o.sourceUrl).toMatch(/^https:\/\/www\.combank\.lk\/rewards-promotion\//);
      expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
    }
  });
});

describe("commercial bank parsing", () => {
  it("names the merchant from the title, or none", () => {
    expect(merchantFromTitle("Enjoy the art of dining at The English Cake Company with ComBank Credit and Debit Cards")).toBe(
      "The English Cake Company",
    );
    expect(merchantFromTitle("Shop at Cool Planet and Win with ComBank Cards")).toBe("Cool Planet");
    expect(merchantFromTitle("Enjoy the art of dining at your favourite restaurant with ComBank Credit and Debit Cards")).toBeUndefined();
    expect(merchantFromTitle("Explore your dream holiday destination effortlessly with ComBank Credit Cards")).toBeUndefined();
  });

  it("reads a list card and an offer page", () => {
    const [card] = listFromHtml(`
      <a class="reward box-shadow active" href="https://www.combank.lk/rewards-promotion/food-restaurants/x-offer">
        <div class="reward-image" style="background-image: url('https://img/x.jpg')"></div>
        <div class="offer-tag percentage"><p>Up to</p><p class='percentage'>15%</p><p>Off</p></div>
        <div class="reward-content"><p class="category">Food</p><h3>X offer</h3>
        <p class="valid-date"> Offer valid till 31st December 2026 </p></div></a>`);
    expect(card).toEqual({
      url: "https://www.combank.lk/rewards-promotion/food-restaurants/x-offer",
      slug: "food-restaurants",
      title: "X offer",
      badge: "Up to 15% Off",
      dateText: "Offer valid till 31st December 2026",
      image: "https://img/x.jpg",
    });
    const d = detailFromHtml(`
      <div class="news-banner-content"><p class="prominent">Offer valid till 20th December 2026</p></div>
      <section class="reward-content"><figure class="reward-image"><img src="https://img/big.jpg"></figure>
      <div class="editor-content"><p><b><u>Terms and conditions</u></b></p><ol><li>Min bill Rs. 5,000</li><li>Max Rs. 2,000</li></ol></div></section>`);
    expect(d).toEqual({ validText: "Offer valid till 20th December 2026", terms: "Min bill Rs. 5,000\nMax Rs. 2,000", image: "https://img/big.jpg" });
  });
});

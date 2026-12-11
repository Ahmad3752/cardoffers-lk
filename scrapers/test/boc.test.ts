import { describe, expect, it } from "vitest";
import { boc, cardsFromHtml, categorySlugs } from "../src/adapters/boc";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("boc");
const drafts = boc.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byId = (id: string) => offers.find((o) => o.id === id)!;

describe("boc adapter (fixture)", () => {
  it("maps every offer and zod accepts all of them", () => {
    expect(raw).toHaveLength(68);
    expect(offers).toHaveLength(68);
    expect(rejected).toEqual([]);
  });

  it("maps a hotel offer for credit and debit cards: GR Plaza 15%", () => {
    const o = byId("boc-travel-and-leisure-gr-plaza");
    expect(o.bankId).toBe("boc");
    expect(o.category).toBe("hotels");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(15);
    expect(o.cardKinds.sort()).toEqual(["credit", "debit"]);
    expect(o.validUntil).toBe("2026-12-31");
    expect(o.location).toBe("Trincomalee, Sri Lanka");
    expect(o.sourceUrl).toBe("https://www.boc.lk/personal-banking/card-offers/travel-and-leisure/gr-plaza/product");
  });

  it("uses the shop's category over a network page when an offer is on both", () => {
    expect(byId("boc-supermarkets-laugfs-supermarket").category).toBe("supermarket");
    expect(byId("boc-supermarkets-laugfs-supermarket").cardKinds).toEqual(["credit"]);
  });

  it("reads 'Up to' headlines and keeps the space", () => {
    const o = byId("boc-automobile-toyotsu-lanka-pvt-ltd");
    expect(o.value).toBe(40);
    expect(o.title).toBe("Up to 40% off at Toyotsu Lanka (Pvt) Ltd");
  });

  it("reads 0% installment plans from the Zero Plans page", () => {
    const o = byId("boc-zero-plans-home-appliances");
    expect(o.offerType).toBe("installment");
    expect(o.value).toBe(60);
  });

  it("reads the card network from Mastercard and Visa pages", () => {
    expect(byId("boc-mastercard-offers-wishque-1").cardNetworks).toEqual(["mastercard"]);
  });
});

describe("html helpers", () => {
  it("cardsFromHtml reads one product card", () => {
    const html = `<a href="https://www.boc.lk/personal-banking/card-offers/dining/x/product" class="swiper-slide product">
      <div class="offers-panel"><div class="offer"><p><strong>UP TO</strong></p><p><strong>42% OFF*</strong></p></div></div>
      <img class="offer-logo" src="https://s3/x.jpg"><h4>Breeze</h4><p class="location-name">Pasikudah</p>
      <div class="description"><p>Up to 42% off for BOC Credit &amp; Debit Cardholders</p></div>
      <table class="highligh-box"><tr><td>Expiration date : </td><td>17 Dec 2026</td></tr></table></a>`;
    expect(cardsFromHtml(html, "dining")).toEqual([
      {
        categorySlug: "dining",
        url: "https://www.boc.lk/personal-banking/card-offers/dining/x/product",
        name: "Breeze",
        panel: "UP TO 42% OFF*",
        location: "Pasikudah",
        description: "Up to 42% off for BOC Credit & Debit Cardholders",
        expires: "17 Dec 2026",
        image: "https://s3/x.jpg",
      },
    ]);
  });

  it("categorySlugs lists category pages once", () => {
    const html = `<a href="https://www.boc.lk/personal-banking/card-offers/dining">a</a>
      <a href="https://www.boc.lk/personal-banking/card-offers/dining/x/product">b</a>
      <a href="https://www.boc.lk/personal-banking/card-offers/online">c</a>`;
    expect(categorySlugs(html)).toEqual(["dining", "online"]);
  });
});

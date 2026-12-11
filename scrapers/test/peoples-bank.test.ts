import { describe, expect, it } from "vitest";
import { categorySlugs, cardsFromHtml, cleanMerchant, peoplesBank, splitTitle } from "../src/adapters/peoples-bank";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("peoples-bank");
const drafts = peoplesBank.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byId = (id: string) => offers.find((o) => o.sourceId === id)!;

describe("peoples-bank adapter (fixture)", () => {
  it("maps every record and zod accepts all of them", () => {
    expect(raw.length).toBeGreaterThan(400);
    expect(offers).toHaveLength(raw.length);
    expect(rejected).toEqual([]);
  });

  it("maps a dining offer: Colombo Steak House 30% off, credit, until 31 Dec", () => {
    const o = byId("colombo-steak-house-30-off-credit");
    expect(o.id).toBe("peoples-bank-colombo-steak-house-30-off-credit");
    expect(o.merchantName).toBe("Colombo Steak House");
    expect(o.category).toBe("dining");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(30);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validUntil).toBe("2026-12-31");
    expect(o.capLkr).toBeUndefined(); // "Maximum bill value" limits the bill, not the discount
    expect(o.sourceUrl).toBe("https://www.peoplesbank.lk/promotion/colombo-steak-house-30-off-credit/");
  });

  it("reads debit from the title suffix and cleans a merchant that repeats the headline", () => {
    const o = byId("crystal-jade-10-off-debit");
    expect(o.merchantName).toBe("Crystal Jade");
    expect(o.cardKinds).toEqual(["debit"]);
    expect(o.title).toBe("Crystal Jade – 10% Off");
  });

  it("reads a minimum bill and a date range (Chamathka)", () => {
    const o = byId("chamathka-20-off-credit");
    expect(o.minSpendLkr).toBe(5000);
    expect(o.validFrom).toBe("2026-11-15");
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("splits broad categories by text: hotels listed under Leisure become hotels", () => {
    expect(offers.some((o) => o.category === "hotels")).toBe(true);
  });

  it("ends offers that run on named days on the last of those days", () => {
    const named = raw.filter((r) => !(r as { end?: string }).end && (r as { validText?: string }).validText);
    expect(named.length).toBeGreaterThan(50);
    const o = byId("hameedia-25-off-credit"); // "(28th, 29th November & 21st, 22nd December 2026)"
    expect(o.validUntil).toBe("2026-12-22");
    expect(o.description).toContain("Valid on 28th, 29th November & 21st, 22nd December 2026");
  });

  it("drops the bank's placeholder logo and strips HTML", () => {
    for (const o of offers) {
      if (o.imageUrl) expect(o.imageUrl).not.toMatch(/PB_LOGO_Pride/);
      expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
    }
  });
});

describe("helpers", () => {
  it("splitTitle takes the card kind off the end", () => {
    expect(splitTitle("Adiyaa &#8211; 30% Off &#8211; Credit")).toEqual({ title: "Adiyaa – 30% Off", kind: "credit" });
    expect(splitTitle("Plain title")).toEqual({ title: "Plain title" });
  });

  it("cleanMerchant keeps only the shop name", () => {
    expect(cleanMerchant("Crystal Jade – 10% Off – Debit")).toBe("Crystal Jade");
    expect(cleanMerchant("KingsBru")).toBe("KingsBru");
  });

  it("categorySlugs lists category links, network pages last", () => {
    const html = `<a href="https://x/promotion-category/visa/?c=1"><a href="https://x/promotion-category/travel/"><a href="https://x/promotion-category/travel/?c=2">`;
    expect(categorySlugs(html)).toEqual(["travel", "visa"]);
  });

  it("cardsFromHtml reads one offer card", () => {
    const html = `<article class="offer-card"><div class="discount-badge">30%</div>
      <div class="offer-image"><img src="https://x/a.png"></div><div class="promo-short"> Kingsbru </div>
      <span class="valid-date"> Till December 31, 2026 </span>
      <a class="share-btn" data-title="Kingsbru &#8211; 30% Off &#8211; Credit" data-description="Dine-in"
         data-location="Kingsbru" data-end-display="December 31, 2026" data-permalink="https://www.peoplesbank.lk/promotion/kingsbru-30-off-credit/"></a></article>`;
    const [card] = cardsFromHtml(html, "restaurants");
    expect(card).toMatchObject({ merchant: "Kingsbru", badge: "30%", end: "December 31, 2026", categorySlug: "restaurants" });
  });
});

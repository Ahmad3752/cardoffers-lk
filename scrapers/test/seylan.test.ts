import { describe, expect, it } from "vitest";
import { calendarDates, cardsFromHtml, categorySlugs, detailFromHtml, isRealPage, seylan } from "../src/adapters/seylan";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("seylan");
const drafts = seylan.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byId = (id: string) => offers.find((o) => o.id === id)!;

describe("seylan adapter (fixture)", () => {
  it("maps every offer and zod accepts all of them", () => {
    expect(raw).toHaveLength(358);
    expect(offers).toHaveLength(358);
    expect(rejected).toEqual([]);
  });

  it("maps a supermarket offer with dates from its own page: SPAR Visa Infinite 30%", () => {
    const o = byId("seylan-spar-visa-infinite-offer-1");
    expect(o.bankId).toBe("seylan");
    expect(o.category).toBe("supermarket");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(30);
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.validFrom).toBe("2026-11-28");
    expect(o.validUntil).toBe("2026-12-24");
    expect(o.sourceUrl).toMatch(/^https:\/\/www\.seylan\.lk\//);
  });

  it("remembers that an offer is listed for credit and debit cards (Dinapala Group)", () => {
    const o = byId("seylan-dinapala-group");
    expect(o.cardKinds.sort()).toEqual(["credit", "debit"]);
    expect(o.category).toBe("electronics");
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("reads installment plans (My Dentist)", () => {
    const o = byId("seylan-my-dentist-pvt-ltd-1");
    expect(o.offerType).toBe("installment");
    expect(o.category).toBe("health");
  });

  it("reads minimum bill and maximum discount from the terms (Keells)", () => {
    const o = byId("seylan-keells");
    expect(o.sourceUrl).toBe("https://www.seylan.lk/promotions/cards/supermarket/keells");
    expect(o.cardTiers.sort()).toEqual(["gold", "platinum", "titanium"]);
    expect(o.minSpendLkr).toBe(8000);
    expect(o.capLkr).toBe(1000);
  });

  it("strips HTML everywhere", () => {
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
  });
});

describe("html helpers", () => {
  it("calendarDates reads the dates inside the calendar link, ignores the placeholder ones", () => {
    expect(calendarDates("https://calendar.google.com/x?text=GALIS&dates=20261226/20261227&details=GALIS")).toEqual({
      from: "2026-12-26",
      until: "2026-12-27",
    });
    expect(calendarDates("https://calendar.google.com/x?dates=20230407T130000/20230407T150000&ctz=A")).toEqual({});
    expect(calendarDates(undefined)).toEqual({});
  });

  it("cardsFromHtml reads one promotion card", () => {
    const html = `<div class="promotion-item"><div class="calender"><a href="https://calendar.google.com/x?dates=20230407T130000/20230407T150000"></a></div>
      <img class="new-promotion-img" src="https://www.seylan.lk/uploads/a.jpg"><h5 class="new-promotion-title">TEA AVENUE</h5>
      <p class="new-promotion-dis">Up to 25% off for Seylan Credit &amp; Debit Cards...</p>
      <a href="https://www.seylan.lk/tea-avenue-1" class="btn new-promotion-btn">READ MORE</a></div>`;
    expect(cardsFromHtml(html, "dining", "credit_card")).toEqual([
      {
        categorySlug: "dining",
        cardTypes: ["credit_card"],
        url: "https://www.seylan.lk/tea-avenue-1",
        name: "TEA AVENUE",
        summary: "Up to 25% off for Seylan Credit & Debit Cards...",
        image: "https://www.seylan.lk/uploads/a.jpg",
      },
    ]);
  });

  it("detailFromHtml reads headline, validity and terms", () => {
    const html = `<div class="offer-detail"><h2 class="h11">KEELLS</h2><p class="h44"> Enjoy 10% off every Saturday </p>
      <h4 class="h22">Details / Promotions</h4><p class="h44"><p>Valid every Saturday until 26th December 2026</p></p>
      <h4 class="h22">Terms and Conditions</h4><div class="des"><ul><li>The Minimum bill value is Rs. 8,000/-</li><li>The Maximum discount is Rs.1,000/-</li></ul></div></div>`;
    expect(detailFromHtml(html)).toEqual({
      headline: "Enjoy 10% off every Saturday",
      validText: "Valid every Saturday until 26th December 2026",
      terms: "The Minimum bill value is Rs. 8,000/-\nThe Maximum discount is Rs.1,000/-",
    });
  });

  it("categorySlugs lists category pages once", () => {
    const html = `<a href="https://www.seylan.lk/promotions/cards/dining">a</a><a href="https://www.seylan.lk/promotions/cards/dining?type[]=credit_card">b</a><a href="https://www.seylan.lk/promotions/cards/style">c</a>`;
    expect(categorySlugs(html)).toEqual(["dining", "style"]);
  });
});

describe("seylan challenge detection", () => {
  it("treats the firewall challenge page as not real, even once its DOM grows, and full pages as real", () => {
    const challenge = `<html><head><title></title><script src="https://x.token.awswaf.com/challenge.js"></script></head><body>${" ".repeat(1500)}</body></html>`;
    expect(isRealPage(challenge)).toBe(false);
    expect(isRealPage(challenge.replace("</body>", `${"<div></div>".repeat(1000)}</body>`))).toBe(false);
    expect(isRealPage("")).toBe(false);
    expect(isRealPage(`<html><title>Promotion Category | Banks in Sri Lanka</title>${"<div>offer</div>".repeat(2000)}</html>`)).toBe(true);
  });
});

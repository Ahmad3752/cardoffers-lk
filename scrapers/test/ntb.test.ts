import { describe, expect, it } from "vitest";
import { listFromHtml, ntb } from "../src/adapters/ntb";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("ntb");
const drafts = ntb.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byMerchant = (m: string) => offers.find((o) => o.merchantName === m)!;

describe("ntb adapter (fixture)", () => {
  it("maps every card and zod accepts all of them", () => {
    expect(raw).toHaveLength(284);
    expect(offers).toHaveLength(284);
    expect(rejected).toEqual([]);
  });

  it("maps a supermarket offer on two named days: Cargills Food City 25%", () => {
    const o = byMerchant("Cargills Food City");
    expect(o.bankId).toBe("ntb");
    expect(o.category).toBe("supermarket");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(25);
    expect(o.validFrom).toBe("2026-11-25");
    expect(o.validUntil).toBe("2026-12-30");
    expect(o.sourceUrl).toMatch(/^https:\/\/www\.nationstrust\.com\/promotions\//);
  });

  it("reads 'Valid till' and ranges that share a month: Daraz 11 to 20 December", () => {
    expect(byMerchant("Galle Face Hotel").validUntil).toBe("2026-12-31");
    const daraz = byMerchant("Daraz");
    expect(daraz.validFrom).toBe("2026-12-11");
    expect(daraz.validUntil).toBe("2026-12-20");
  });

  it("keeps offers without a percent as 'other' (Special Savings)", () => {
    expect(byMerchant("Access Motors").offerType).toBe("other");
  });

  it("does not list the bank's general terms page as an offer", () => {
    expect(offers.some((o) => /general-terms/.test(o.sourceUrl))).toBe(false);
  });
});

describe("listFromHtml", () => {
  it("reads one promo box and skips duplicates and the terms page", () => {
    const box = (href: string) => `<div class="promo-box"><div class="promo-image"><img src="https://assets/x.png"><div class="tag">Supermarket</div></div>
      <div class="info"><h6>SPAR Supermarket</h6><h5>20% savings</h5></div>
      <div class="promo-footer"><small>Valid on 29 November and 19 &amp; 30 December</small><a href="${href}">Learn More</a></div></div>`;
    const items = listFromHtml(
      box("https://www.nationstrust.com/promotions/20-savings-39") +
        box("https://www.nationstrust.com/promotions/20-savings-39") +
        box("https://www.nationstrust.com/promotions/general-terms-and-condition-for-offers"),
    );
    expect(items).toEqual([
      {
        url: "https://www.nationstrust.com/promotions/20-savings-39",
        merchant: "SPAR Supermarket",
        headline: "20% savings",
        tag: "Supermarket",
        validText: "Valid on 29 November and 19 & 30 December",
        image: "https://assets/x.png",
      },
    ]);
  });
});

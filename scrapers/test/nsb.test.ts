import { describe, expect, it } from "vitest";
import { lastListPage, listFromHtml, merchantFrom, nsb, postFromHtml } from "../src/adapters/nsb";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("nsb");
const drafts = nsb.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byMerchant = (m: string) => offers.find((o) => o.merchantName === m)!;

describe("nsb adapter (fixture)", () => {
  it("maps every post and zod accepts all of them", () => {
    expect(raw.length).toBeGreaterThan(15);
    expect(offers).toHaveLength(raw.length);
    expect(rejected).toEqual([]);
  });

  it("maps a debit-card percent offer with an end date: Christell Wellness", () => {
    const o = byMerchant("Christell Wellness");
    expect(o.bankId).toBe("nsb");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(50);
    expect(o.category).toBe("health");
    expect(o.cardKinds).toEqual(["debit"]);
    expect(o.validUntil).toBe("2025-12-31");
    expect(o.sourceUrl).toBe("https://www.nsb.lk/enjoy-up-to-50-off-at-christell-wellness-with-your-nsb-mastercard-debit-card/");
  });

  it("keeps both card kinds when the text says so (Kelly Felder)", () => {
    expect(byMerchant("Kelly Felder").cardKinds.sort()).toEqual(["credit", "debit"]);
  });

  it("reads cashback offers", () => {
    expect(offers.some((o) => o.offerType === "cashback")).toBe(true);
  });

  it("strips HTML everywhere", () => {
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
  });
});

describe("helpers", () => {
  it.each([
    ["Enjoy a 20% off at Kelly Felder with your NSB Mastercard Debit Card!", "Kelly Felder"],
    ["Enjoy 10% off @ Galis Lingerie with NSB Debit Card", "Galis Lingerie"],
    ["Enjoy 20% off @ Fitness First LK by NSB Mastercard", "Fitness First LK"],
  ])("merchantFrom(%s)", (title, expected) => {
    expect(merchantFrom(title)).toBe(expected);
  });

  it("listFromHtml reads title, link and excerpt", () => {
    const html = `<div class="media-center-item"><h5> Enjoy 10% off @ Zig Zag with NSB Debit Card </h5>
      <div class="media-center-content"><p>Discount : 10% Off ...</p><a href="https://www.nsb.lk/zig-zag/" class="btn btn-1">Read More</a></div></div>`;
    expect(listFromHtml(html)).toEqual([
      { url: "https://www.nsb.lk/zig-zag/", title: "Enjoy 10% off @ Zig Zag with NSB Debit Card", excerpt: "Discount : 10% Off ..." },
    ]);
  });

  it("postFromHtml reads the paragraphs, bullets and first picture", () => {
    const html = `<div class="media-center-content"><p><img src="https://www.nsb.lk/a.jpg"></p><p>Exclusively for NSB debit cards</p>
      <ul><li>15% off on facials</li><li>Offer period : 1st to 31st December 2025</li></ul></div>`;
    expect(postFromHtml(html)).toEqual({
      body: "Exclusively for NSB debit cards\n15% off on facials\nOffer period : 1st to 31st December 2025",
      image: "https://www.nsb.lk/a.jpg",
    });
  });

  it("lastListPage finds the highest page link", () => {
    expect(lastListPage(`<a href="/category/card-offers/page/2/"><a href="/category/card-offers/page/3/">`)).toBe(3);
    expect(lastListPage("<p>none</p>")).toBe(1);
  });
});

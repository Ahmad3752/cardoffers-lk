import { describe, expect, it } from "vitest";
import { blocksFromHtml, dfcc } from "../src/adapters/dfcc";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const raw = await loadFixture("dfcc");
const drafts = dfcc.toOffers(raw, new Date("2026-12-11T06:00:00Z"));
const { offers, rejected } = finalizeOffers(drafts, "2026-12-11");
const byName = (n: string) => offers.find((o) => o.merchantName === n)!;

describe("dfcc adapter (fixture)", () => {
  it("maps every fixture record (Visa + Mastercard pages) and zod accepts all", () => {
    expect(raw).toHaveLength(153);
    expect(offers).toHaveLength(153);
    expect(rejected).toEqual([]);
  });

  it("reads dates from the block fields: Icon Cancer Centre, Visa, 10%", () => {
    const o = byName("Icon Cancer Centre and Icon Health Screening");
    expect(o.bankId).toBe("dfcc");
    expect(o.offerType).toBe("percent");
    expect(o.value).toBe(10);
    expect(o.category).toBe("health");
    expect(o.cardKinds).toEqual(["credit"]);
    expect(o.cardNetworks).toEqual(["visa"]);
    expect(o.validFrom).toBe("2025-12-25"); // 18:30Z is already the 25th in Colombo
    expect(o.validUntil).toBe("2026-12-24");
    expect(o.sourceUrl).toBe("https://www.dfcc.lk/cards/credit-card-offers/visa-offers");
    expect(o.imageUrl).toMatch(/^https:\/\/properties\.dfcc\.lk\/dfccweb\/uploads\/.+\.jpg$/);
  });

  it("reads 'Valid till' text and the Mastercard network, with a minimum spend (Delifrance)", () => {
    const o = byName("Delifrance");
    expect(o.value).toBe(15);
    expect(o.minSpendLkr).toBe(2500);
    expect(o.cardNetworks).toEqual(["mastercard"]);
    expect(o.validUntil).toBe("2026-12-31");
  });

  it("reads weekday limits from the period text (Balinese Ayu Spa, Thursdays)", () => {
    const o = byName("Balinese Ayu Spa");
    expect(o.days).toEqual(["thu"]);
    expect(o.category).toBe("leisure");
    expect(o.validUntil).toBe("2027-02-28");
  });

  it("keeps non-percent perks as offerType other and strips HTML", () => {
    expect(byName("Ascott Star Rewards").offerType).toBe("other");
    for (const o of offers) expect(o.description).not.toMatch(/<[a-z/][^>]*>/i);
  });

  it("gives every offer a headline that is not the shared eligibility sentence", () => {
    for (const o of offers) expect(o.title).not.toMatch(/Offer valid on DFCC/);
  });
});

describe("blocksFromHtml", () => {
  it("dedupes blocks the payload repeats and ignores other block types", () => {
    const block = (id: number, type: string) =>
      `{"id":${id},"content":{"offer_name":"X${id}"},"type":"${type}","medias":[]}`;
    const chunk = [block(1, "card_offers_item"), block(1, "card_offers_item"), block(2, "other_item")].join(",");
    const html = `<script>self.__next_f.push([1,${JSON.stringify(`[${chunk}]`)}])</script>`;
    expect(blocksFromHtml(html).map((b) => b.id)).toEqual([1]);
  });
});

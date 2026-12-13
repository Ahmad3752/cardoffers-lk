import { describe, expect, it } from "vitest";
import { cargillsVia, detailFromHtml, listFromHtml, VIA } from "../src/adapters/slcardoffers";
import { loadFixture } from "../src/lib/raw";
import { finalizeOffers } from "../src/pipeline/normalize";

const now = new Date("2026-12-13T06:00:00Z");

describe("cargills via slcardoffers.com (fixture)", async () => {
  const raw = await loadFixture("cargills");
  const { offers, rejected } = finalizeOffers(cargillsVia.toOffers(raw, now), "2026-12-13");

  it("maps every record and zod accepts all of them", () => {
    expect(raw).toHaveLength(36);
    expect(offers).toHaveLength(36);
    expect(rejected).toEqual([]);
  });

  it("maps credit and debit versions of the supermarket offer", () => {
    const sm = offers.filter((o) => o.category === "supermarket" && o.merchantName.startsWith("Cargills Food City"));
    expect(sm.map((o) => [o.cardKinds, o.value]).sort()).toEqual([
      [["credit"], 20],
      [["debit"], 15],
    ]);
    for (const o of offers) {
      expect(o.bankId).toBe("cargills");
      expect(o.via).toBe(VIA);
    }
  });
});

describe("slcardoffers parsing", () => {
  it("lists offer ids and sees the next page", () => {
    const html = `<a href="/offers/sampath-1">x</a><a href="/offers/sampath-1">x</a><a href="/offers/sampath-2">y</a>
      <a href="/?bank=sampath&amp;page=3">Next</a>`;
    expect(listFromHtml(html, 2)).toEqual({ ids: ["sampath-1", "sampath-2"], hasNext: true });
    expect(listFromHtml(html, 3).hasNext).toBe(false);
  });

  it("reads JSON-LD, the details list and the bank links", () => {
    const html = `<script type="application/ld+json">{"@type":"BreadcrumbList"}</script>
      <script type="application/ld+json">{"@type":"Offer","name":"20% at X","description":"20% off","category":"Dining",
        "validFrom":"2026-11-01","validThrough":"2026-12-30","seller":{"name":"X"},"priceSpecification":{"description":"20% off"}}</script>
      <dl><div><dt>Eligible cards</dt><dd>Credit · Visa</dd></div><div><dt>Last checked</dt><dd>Nov 9, 2026</dd></div></dl>
      <a href="https://www.sampath.lk/a">View at bank</a><a href="https://www.sampath.lk/t">View terms</a>`;
    expect(detailFromHtml("sampath-9", html)).toMatchObject({
      id: "sampath-9",
      name: "20% at X",
      merchant: "X",
      category: "Dining",
      validThrough: "2026-12-30",
      value: "20% off",
      details: { "Eligible cards": "Credit · Visa", "Last checked": "Nov 9, 2026" },
      bankUrl: "https://www.sampath.lk/a",
      termsUrl: "https://www.sampath.lk/t",
    });
    expect(detailFromHtml("x", "<p>no data</p>")).toBeUndefined();
  });
});

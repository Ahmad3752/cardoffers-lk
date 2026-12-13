import { describe, expect, it } from "vitest";
import { decodeEntities, stripHtml } from "../src/normalize/html";

describe("decodeEntities", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("Visa&reg; &amp; Mastercard&#174; &#x27;Gold&#x27;")).toBe("Visa® & Mastercard® 'Gold'");
  });

  it("decodes the spacing entities Sampath uses (&ensp;)", () => {
    expect(stripHtml("Stay Period &ensp;&ensp;&ensp; - Valid from 21st")).toBe("Stay Period - Valid from 21st");
  });

  it("leaves unknown entities untouched", () => {
    expect(decodeEntities("a &foo; b")).toBe("a &foo; b");
  });
});

describe("stripHtml", () => {
  it("returns empty string for null/undefined/empty", () => {
    expect(stripHtml(null)).toBe("");
    expect(stripHtml(undefined)).toBe("");
    expect(stripHtml("")).toBe("");
  });

  it("strips a Sampath-style description", () => {
    expect(
      stripHtml("<p><strong>20% Discount</strong> on Double &amp; Triple room bookings</p>"),
    ).toBe("20% Discount on Double & Triple room bookings");
  });

  it("keeps paragraph and <br> line breaks", () => {
    expect(stripHtml("<p>Booking period: 01 Dec</p><p>Stay period:<br/>till 31 Dec</p>")).toBe(
      "Booking period: 01 Dec\nStay period:\ntill 31 Dec",
    );
  });

  it("turns list items into dashed lines", () => {
    expect(
      stripHtml("<ol><li>Valid for dine-in only.</li><li>Not valid on Poya days.</li></ol>"),
    ).toBe("- Valid for dine-in only.\n- Not valid on Poya days.");
  });

  it("removes scripts, styles and comments", () => {
    expect(stripHtml("<style>p{color:red}</style><!-- x --><p>Hi<script>alert(1)</script></p>")).toBe("Hi");
  });

  it("collapses whitespace and nbsp", () => {
    expect(stripHtml("  Valid&nbsp;&nbsp;on   all\t\tSampath&reg;   Credit Cards  ")).toBe(
      "Valid on all Sampath® Credit Cards",
    );
  });

  it("drops empty paragraphs", () => {
    expect(stripHtml("<p>&nbsp;</p><p>Offer</p><p> </p>")).toBe("Offer");
  });
});

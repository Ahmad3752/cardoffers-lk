import { describe, expect, it } from "vitest";
import * as shared from "../src/index";

describe("package entry", () => {
  it("exports schemas and every normalizer", () => {
    for (const name of [
      "Offer", "Bank", "Card", "Merchant", "stripHtml", "parseCategory", "parsePercent", "parseCapLkr",
      "parseMinSpend", "parseDays", "parseCards", "parseDate", "parseOfferType",
    ]) {
      expect(shared, name).toHaveProperty(name);
    }
  });
});

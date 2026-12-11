import { describe, expect, it } from "vitest";
import { sortCards } from "../lib/cards";

const card = (name: string, kind: "credit" | "debit" | "prepaid", tier: string | null = null) => ({ name, kind, tier });

describe("sortCards", () => {
  it("lists debit first, then credit, then prepaid", () => {
    const sorted = sortCards([card("Prepaid", "prepaid"), card("Credit", "credit"), card("Debit", "debit")]);
    expect(sorted.map((c) => c.kind)).toEqual(["debit", "credit", "prepaid"]);
  });

  it("puts the lowest tier first inside a kind", () => {
    const sorted = sortCards([
      card("Visa Infinite", "credit", "infinite"),
      card("Visa Gold", "credit", "gold"),
      card("World Mastercard", "credit", "world"),
      card("Visa Platinum", "credit", "platinum"),
      card("Visa Signature", "credit", "signature"),
      card("Plain credit card", "credit"),
      card("Visa Titanium", "credit", "titanium"),
    ]);
    expect(sorted.map((c) => c.name)).toEqual([
      "Plain credit card",
      "Visa Gold",
      "Visa Titanium",
      "Visa Platinum",
      "Visa Signature",
      "World Mastercard",
      "Visa Infinite",
    ]);
  });

  it("does not change the list it is given", () => {
    const input = [card("B", "credit"), card("A", "debit")];
    sortCards(input);
    expect(input.map((c) => c.name)).toEqual(["B", "A"]);
  });
});

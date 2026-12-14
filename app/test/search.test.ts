import { describe, expect, it } from "vitest";
import { cardValue, hrefWith, readQuery } from "../lib/search";

describe("readQuery", () => {
  it("starts at dining, best deal first", () => {
    expect(readQuery({})).toEqual({ q: undefined, bank: undefined, card: undefined, category: "dining", kind: undefined, sort: "best" });
  });

  it("searches everywhere unless a category is picked", () => {
    expect(readQuery({ q: "keells" }).category).toBe("all");
    expect(readQuery({ q: "keells", category: "supermarket" }).category).toBe("supermarket");
  });

  it("reads the Card dropdown as a card type or a single card", () => {
    expect(readQuery({ card: "credit" })).toMatchObject({ kind: "credit", card: undefined });
    expect(readQuery({ card: "peoples-bank-debit" })).toMatchObject({ kind: undefined, card: "peoples-bank-debit" });
  });

  it("still reads kind= from older links, and ignores junk", () => {
    expect(readQuery({ kind: "debit" }).kind).toBe("debit");
    expect(readQuery({ kind: "gold", sort: "random", category: "nope" })).toMatchObject({ kind: undefined, sort: "best", category: "dining" });
  });

  it("drops the removed Day filter", () => {
    expect(readQuery({ today: "1" })).not.toHaveProperty("today");
  });
});

describe("hrefWith and cardValue", () => {
  it("leaves out empty and default values", () => {
    expect(hrefWith({}, {})).toBe("/");
    expect(hrefWith({ category: "dining", sort: "best" }, { bank: "peoples-bank" })).toBe("/?category=dining&bank=peoples-bank");
  });

  it("round-trips through readQuery", () => {
    const q = readQuery({ q: "pizza", category: "dining", bank: "hnb", card: "debit", sort: "ending" });
    expect(hrefWith(q, {})).toBe("/?q=pizza&category=dining&bank=hnb&card=debit&sort=ending");
    expect(cardValue(q)).toBe("debit");
  });
});

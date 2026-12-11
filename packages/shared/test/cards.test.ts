import { describe, expect, it } from "vitest";
import { parseCards } from "../src/normalize/cards";

describe("parseCards", () => {
  it.each([
    [
      "Visa Infinite",
      { kinds: [], networks: ["visa"], tiers: ["infinite"] },
    ],
    [
      "Platinum Mastercard credit",
      { kinds: ["credit"], networks: ["mastercard"], tiers: ["platinum"] },
    ],
    [
      "Valid for all Sampath Bank Credit &amp; Debit Cards",
      { kinds: ["credit", "debit"], networks: [], tiers: [] },
    ],
    [
      "Sampath Visa Signature, Visa Infinite & World Mastercard Credit Cards",
      { kinds: ["credit"], networks: ["visa", "mastercard"], tiers: ["signature", "infinite", "world"] },
    ],
    [
      "HNB American Express Gold and Platinum credit cards",
      { kinds: ["credit"], networks: ["amex"], tiers: ["gold", "platinum"] },
    ],
    [
      "UnionPay Classic debit cards",
      { kinds: ["debit"], networks: ["unionpay"], tiers: ["classic"] },
    ],
    [
      "Corporate credit cards excluded",
      { kinds: ["credit"], networks: [], tiers: ["corporate"] },
    ],
    [
      "Mastercard World Elite and JCB Premium cards",
      { kinds: [], networks: ["mastercard", "jcb"], tiers: ["world", "premium"] },
    ],
  ] as const)("%s", (input, expected) => {
    expect(parseCards(input)).toEqual(expected);
  });

  it("does not treat 'visa services' or 'around the world' as card info", () => {
    expect(parseCards("Free visa services for travel around the world")).toEqual({
      kinds: [],
      networks: [],
      tiers: [],
    });
  });

  it("returns empty arrays for empty input", () => {
    expect(parseCards(undefined)).toEqual({ kinds: [], networks: [], tiers: [] });
  });
});

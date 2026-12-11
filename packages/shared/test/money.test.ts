import { describe, expect, it } from "vitest";
import { parseCapLkr, parseLkrAmount, parseMinSpend, parsePercent } from "../src/normalize/money";

describe("parseLkrAmount", () => {
  it("handles separators and decimals", () => {
    expect(parseLkrAmount("5,000")).toBe(5000);
    expect(parseLkrAmount("2500.00")).toBe(2500);
    expect(parseLkrAmount("1,250,000")).toBe(1250000);
  });
});

describe("parsePercent", () => {
  it.each([
    ["20% off", 20],
    ["20% Discount on Double & Triple room bookings", 20],
    ["Enjoy upto 50 percent savings", 50],
    ["Save 12.5 % on your bill", 12.5],
    ["Up to 15%off on total bill", 15],
    ["0% installment plans and 10% off", 10],
  ])("%s -> %s", (input, expected) => {
    expect(parsePercent(input)).toBe(expected);
  });

  it.each([["Flash Offer"], ["Buy 1 Get 1 free"], [""], [null]])("%s -> undefined", (input) => {
    expect(parsePercent(input)).toBeUndefined();
  });
});

describe("parseCapLkr", () => {
  it.each([
    ["20% off, max Rs. 5,000", 5000],
    ["Maximum discount of LKR 10,000 per card", 10000],
    ["Discount capped at Rs 7,500 per transaction", 7500],
    ["Savings up to Rs. 3,000", 3000],
    ["Max. Rs.2500 per bill", 2500],
    ["Rs. 4,000 maximum per card per month", 4000],
    ["limited to LKR 2,000.00", 2000],
  ])("%s -> %s", (input, expected) => {
    expect(parseCapLkr(input)).toBe(expected);
  });

  it.each([["20% off on total bill"], ["Up to 20% off"], ["bills above Rs 2,500"], ["Maximum LKR 1 mn."], ["Maximum LKR 2 million"], [undefined]])(
    "%s -> undefined",
    (input) => {
      expect(parseCapLkr(input)).toBeUndefined();
    },
  );
});

describe("parseMinSpend", () => {
  it.each([
    ["bills above Rs 2,500", 2500],
    ["Minimum spend of LKR 10,000", 10000],
    ["on a minimum bill value of Rs. 3,000", 3000],
    ["Min. transaction Rs.5000", 5000],
    ["valid for transactions over LKR 15,000", 15000],
    ["Rs. 2,500 and above", 2500],
    ["on bills of LKR 20,000 or more", 20000],
  ])("%s -> %s", (input, expected) => {
    expect(parseMinSpend(input)).toBe(expected);
  });

  it.each([["max Rs. 5,000"], ["20% off"], ["Minimum 2 guests"], [null]])("%s -> undefined", (input) => {
    expect(parseMinSpend(input)).toBeUndefined();
  });
});

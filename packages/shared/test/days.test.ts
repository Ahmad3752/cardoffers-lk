import { describe, expect, it } from "vitest";
import { parseDays } from "../src/normalize/days";

describe("parseDays", () => {
  it.each([
    ["Valid every Friday", ["fri"]],
    ["Fridays & Saturdays only", ["fri", "sat"]],
    ["Valid on weekends", ["sat", "sun"]],
    ["Weekdays only", ["mon", "tue", "wed", "thu", "fri"]],
    ["Mon to Thu", ["mon", "tue", "wed", "thu"]],
    ["Monday - Thursday", ["mon", "tue", "wed", "thu"]],
    ["from Friday to Monday", ["mon", "fri", "sat", "sun"]],
    ["Every Tuesday and on weekends", ["tue", "sat", "sun"]],
    ["Wed, Thurs & Sun.", ["wed", "thu", "sun"]],
  ] as const)("%s -> %j", (input, expected) => {
    expect(parseDays(input)).toEqual(expected);
  });

  it.each([
    ["Valid every day"],
    ["Daily"],
    ["Monday to Sunday"],
    ["20% off on total bill"],
    ["Valid till 31st December 2026"],
    ["Enjoy sunset dinners"],
    [""],
    [null],
  ])("%s -> all", (input) => {
    expect(parseDays(input)).toBe("all");
  });
});

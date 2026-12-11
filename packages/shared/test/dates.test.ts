import { describe, expect, it } from "vitest";
import { parseDate, toIsoDateColombo } from "../src/normalize/dates";

describe("parseDate", () => {
  it.each([
    // epoch ms as seen in Sampath's expire_on (2026-12-16 23:59 in Colombo)
    ["1797445740000", "2026-12-16"],
    [1797445740000, "2026-12-16"],
    // 2026-12-31 20:00 UTC is already 1 Jan in Colombo
    [Date.UTC(2026, 11, 31, 20, 0), "2027-01-01"],
    ["2026-12-31", "2026-12-31"],
    ["2026-12-31T10:00:00.000Z", "2026-12-31"],
    ["31st December 2026", "2026-12-31"],
    ["Valid till 1st of Jan 2027", "2027-01-01"],
    ["31 Dec 2026", "2026-12-31"],
    ["December 31, 2026", "2026-12-31"],
    ["Sept 3rd, 2026", "2026-09-03"],
    ["31/12/2026", "2026-12-31"],
    ["05.01.2027", "2027-01-05"],
    ["15-06-2026", "2026-06-15"],
  ])("%s -> %s", (input, expected) => {
    expect(parseDate(input)).toBe(expected);
  });

  it.each([["31st February 2026"], ["2026-13-01"], ["no end date"], [""], [null], [undefined]])(
    "%s -> undefined",
    (input) => {
      expect(parseDate(input)).toBeUndefined();
    },
  );
});

describe("toIsoDateColombo", () => {
  it("formats in Sri Lanka time", () => {
    expect(toIsoDateColombo(new Date("2026-12-11T19:00:00Z"))).toBe("2026-12-12");
  });
});

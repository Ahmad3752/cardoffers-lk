import { describe, expect, it } from "vitest";
import { parseDate, parseValidity, toIsoDateColombo } from "../src/normalize/dates";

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

describe("parseValidity", () => {
  const today = "2026-12-11";
  it.each([
    ["Valid till 20th December 2026", undefined, "2026-12-20"],
    ["Till 31st December 2026", undefined, "2026-12-31"],
    ["25th December 2025 to 24th December 2026", "2025-12-25", "2026-12-24"],
    ["1st January to 31st December 2026", "2026-01-01", "2026-12-31"],
    ["Valid from 15 November to 20 December 2026", "2026-11-15", "2026-12-20"],
    ["Every Thursday from 5th March 2026 to 4th February 2027", "2026-03-05", "2027-02-04"],
    // no years at all: the offer is still listed, so it ends on or after today
    ["Valid every Thursday from 21st Aug to 20th Jan", "2026-08-21", "2027-01-20"],
    ["Valid till 20th December", undefined, "2026-12-20"],
    ["Valid till 5th January", undefined, "2027-01-05"],
    // a range whose first day has no month of its own
    ["Valid from 11 to 20 December 2026", "2026-12-11", "2026-12-20"],
    ["Valid from 19 to 21 November and 11 to 13 December 2026", "2026-11-19", "2026-12-13"],
    ["Valid 5th-9th January 2027", "2027-01-05", "2027-01-09"],
    // a month with no day: to the end of that month (Commercial Bank)
    ["Offer valid from 20th to 30th of every month till December 2026", undefined, "2026-12-31"],
    ["Valid until end of February 2027", undefined, "2027-02-28"],
    // "from" names the merchant here, not a start date (Pan Asia)
    ["Surprises from Junior Warehouse. 20% off on 14th and 15th December 2026.", undefined, "2026-12-15"],
    ["Offer valid from 24th to 11th of every month till 31st December 2026", undefined, "2026-12-31"],
  ])("%s", (text, from, until) => {
    const r = parseValidity(text, today);
    expect(r.validFrom).toBe(from);
    expect(r.validUntil).toBe(until);
  });

  it("reads a lone start date as validFrom", () => {
    expect(parseValidity("Valid from 1st December 2026", today)).toEqual({ validFrom: "2026-12-01" });
  });

  it.each([[""], [null], [undefined], ["all year round"]])("returns nothing for %s", (t) => {
    expect(parseValidity(t, today)).toEqual({});
  });
});

import { describe, expect, it } from "vitest";
import { formatSummary, parseArgs } from "../src/pipeline/cli";

describe("parseArgs", () => {
  it("defaults to all banks from the network", () => {
    expect(parseArgs([])).toEqual({ fromFixtures: false });
  });

  it("reads --only in both forms and comma lists", () => {
    expect(parseArgs(["--only", "hnb"]).only).toEqual(["hnb"]);
    expect(parseArgs(["--only=hnb,sampath"]).only).toEqual(["hnb", "sampath"]);
    expect(parseArgs(["--only", "hnb", "--only", "dfcc"]).only).toEqual(["hnb", "dfcc"]);
  });

  it("reads --skip in both forms and comma lists", () => {
    expect(parseArgs(["--skip", "boc,ntb"]).skip).toEqual(["boc", "ntb"]);
    expect(parseArgs(["--skip=commercial-bank"]).skip).toEqual(["commercial-bank"]);
    expect(() => parseArgs(["--skip"])).toThrow();
  });

  it("reads --from-fixtures", () => {
    expect(parseArgs(["--from-fixtures", "--only", "hnb"])).toEqual({ fromFixtures: true, only: ["hnb"] });
  });

  it("rejects unknown flags and a bare --only", () => {
    expect(() => parseArgs(["--fast"])).toThrow(/unknown argument/);
    expect(() => parseArgs(["--only"])).toThrow(/needs a bank id/);
  });
});

describe("formatSummary", () => {
  it("prints an aligned table and errors underneath", () => {
    const out = formatSummary([
      { bank: "hnb", status: "ok", found: 1320, new: 1320, updated: 0, removed: 0, ms: 61000 },
      { bank: "boc", status: "blocked", found: 0, new: 0, updated: 0, removed: 0, ms: 300, error: "HTTP 403" },
    ]);
    const lines = out.split("\n");
    expect(lines[0]).toMatch(/^bank\s+\| status\s+\| found \| new\s+\| updated \| removed \| ms\s*$/);
    expect(lines[2]).toMatch(/^hnb\s+\| ok\s+\| 1320/);
    expect(out).toContain("boc: HTTP 403");
  });
});

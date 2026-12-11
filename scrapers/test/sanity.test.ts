import { describe, expect, it } from "vitest";
import { checkSanity } from "../src/pipeline/sanity";

describe("checkSanity", () => {
  it("passes a normal run", () => {
    expect(checkSanity({ found: 100, rejected: 5, lastGoodCount: 110 })).toEqual({ ok: true });
  });

  it("passes a first run with no history", () => {
    expect(checkSanity({ found: 10, rejected: 0 })).toEqual({ ok: true });
  });

  it("fails on 0 offers", () => {
    expect(checkSanity({ found: 0, rejected: 0 }).ok).toBe(false);
  });

  it("fails when zod rejects more than 20%", () => {
    expect(checkSanity({ found: 100, rejected: 20 }).ok).toBe(true);
    const r = checkSanity({ found: 100, rejected: 21 });
    expect(r).toEqual({ ok: false, reason: expect.stringMatching(/rejected 21\/100/) });
  });

  it("fails when the count drops more than 60% vs. the last good run", () => {
    expect(checkSanity({ found: 40, rejected: 0, lastGoodCount: 100 }).ok).toBe(true);
    expect(checkSanity({ found: 39, rejected: 0, lastGoodCount: 100 })).toEqual({
      ok: false,
      reason: expect.stringMatching(/dropped from 100 to 39/),
    });
  });
});

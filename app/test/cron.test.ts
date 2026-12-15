import { describe, expect, it } from "vitest";
import { dispatchRequest, isCronAuthorized } from "../lib/cron";

describe("isCronAuthorized", () => {
  it("accepts only the exact bearer secret", () => {
    expect(isCronAuthorized("Bearer s3cret-value", "s3cret-value")).toBe(true);
    expect(isCronAuthorized("Bearer wrong", "s3cret-value")).toBe(false);
    expect(isCronAuthorized("s3cret-value", "s3cret-value")).toBe(false);
    expect(isCronAuthorized(null, "s3cret-value")).toBe(false);
  });

  it("refuses everyone when no secret is configured", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
  });
});

describe("dispatchRequest", () => {
  it("asks GitHub to run the daily scrape on main", () => {
    const { url, init } = dispatchRequest("tok");
    expect(url).toBe("https://api.github.com/repos/Ahmad3752/cardoffers-lk/actions/workflows/scrape.yml/dispatches");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body as string)).toEqual({ ref: "main" });
  });
});

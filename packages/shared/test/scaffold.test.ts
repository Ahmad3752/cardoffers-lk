import { describe, expect, it } from "vitest";
import { SHARED_PACKAGE } from "../src/index";

// Dummy test so the scaffold's `npm test` has something to run. Step 2 adds real normalizer tests.
describe("scaffold", () => {
  it("imports the shared package", () => {
    expect(SHARED_PACKAGE).toBe("@cardoffers/shared");
  });
});

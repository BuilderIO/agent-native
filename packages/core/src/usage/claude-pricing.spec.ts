import { describe, expect, it } from "vitest";

import { calculateCost } from "./store.js";

describe("Claude Sonnet 5.5 pricing", () => {
  it("uses the listed input, output, cache-read, and cache-write rates", () => {
    const model = "claude-sonnet-5-5";

    expect(calculateCost(1_000_000, 0, model)).toBe(20_000);
    expect(calculateCost(0, 1_000_000, model)).toBe(100_000);
    expect(calculateCost(0, 0, model, 1_000_000)).toBe(1_000);
    expect(calculateCost(0, 0, model, 0, 1_000_000)).toBe(25_000);
    expect(calculateCost(0, 0, model, 0, 1_000_000, 1_000_000)).toBe(40_000);
  });
});

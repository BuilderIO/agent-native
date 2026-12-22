import { describe, expect, it } from "vitest";

import { formatCredits, formatCreditsAxisTick } from "./credit-format";

describe("formatCreditsAxisTick", () => {
  it("keeps the amount and unit on one line with a no-break space", () => {
    expect(formatCreditsAxisTick(0)).toBe("0\u00a0credits");
    expect(formatCreditsAxisTick(1)).toBe("1\u00a0credit");
    expect(formatCreditsAxisTick(2)).toBe("2\u00a0credits");
  });

  it("reads as the spaced label once the no-break space is normalized", () => {
    for (const value of [0, 1, 2, 0.5]) {
      expect(formatCreditsAxisTick(value).replace(/\u00a0/g, " ")).toBe(
        formatCredits(value),
      );
    }
  });
});

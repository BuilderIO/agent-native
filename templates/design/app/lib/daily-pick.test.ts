import { describe, expect, it } from "vitest";

import { pickForToday } from "./daily-pick";

const DAY_MS = 86_400_000;

describe("pickForToday", () => {
  it("keeps one item all UTC day and moves to the next each day", () => {
    const items = ["a", "b", "c"] as const;
    expect(pickForToday(items, 0)).toBe("a");
    expect(pickForToday(items, DAY_MS - 1)).toBe("a");
    expect(pickForToday(items, DAY_MS)).toBe("b");
    expect(pickForToday(items, 2 * DAY_MS)).toBe("c");
    expect(pickForToday(items, 3 * DAY_MS)).toBe("a");
  });
});

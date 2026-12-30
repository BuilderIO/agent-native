import { describe, expect, it } from "vitest";

import { fuseMatches, LANE_DEPTH } from "./search-lanes.js";

const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix}${index}`);

describe("fuseMatches", () => {
  it("keeps a result titled exactly as searched first", () => {
    expect(fuseMatches(["a", "b"], ["b", "c"], ["a"]).ids[0]).toBe("a");
  });

  it("says how each result matched among all the matches, past the merge depth too", () => {
    const fused = fuseMatches(
      [...ids("w", LANE_DEPTH), "late"],
      ["late", "m"],
      [],
    );
    expect(fused.matchedBy.get("late")).toBe("both");
    expect(fused.matchedBy.get("w0")).toBe("words");
    expect(fused.matchedBy.get("m")).toBe("meaning");
  });

  it("keeps every word match and counts the meaning matches it leaves out", () => {
    const words = ids("w", LANE_DEPTH + 5);
    const meaning = ids("m", LANE_DEPTH + 1);
    const fused = fuseMatches(words, meaning, []);
    expect(words.every((id) => fused.ids.includes(id))).toBe(true);
    expect(fused.ids).not.toContain(`m${LANE_DEPTH}`);
    expect(fused.omitted).toBe(1);
  });
});

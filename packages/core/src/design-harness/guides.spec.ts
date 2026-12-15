import { describe, expect, it } from "vitest";

import { designGuides, guideIdSchema } from "./guides.js";

describe("shared design guides", () => {
  it("accepts exactly the guide ids that have guidance", () => {
    expect(guideIdSchema.options).toEqual(Object.keys(designGuides));
    expect(guideIdSchema.safeParse("dashboard").success).toBe(false);
  });

  // Hosts outside Design have none of its tools; they override an entry to name their own.
  it.each(Object.entries(designGuides))(
    "gives %s instructions that name no product's tools",
    (_id, guidance) => {
      expect(guidance.length).toBeGreaterThan(80);
      expect(guidance).not.toMatch(
        /\b[a-z]+(?:-[a-z]+)*-(?:design|screens?|screenshot|snapshot)\b|\btargetNodeIds\b|\bAssets\b/,
      );
    },
  );
});

import { describe, expect, it } from "vitest";

import { designCopyForFusionError } from "./fusion-errors.js";

describe("designCopyForFusionError", () => {
  it("replaces the plan-cap pitch with Design's own copy", () => {
    const copy = designCopyForFusionError(
      "Your plan is limited to 5 projects. Please upgrade your plan.",
    );
    expect(copy).not.toMatch(/upgrade/i);
  });

  it("passes other messages through", () => {
    expect(designCopyForFusionError("Merge conflict")).toBe("Merge conflict");
  });
});

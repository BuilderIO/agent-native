import { describe, expect, it } from "vitest";

import {
  actionPreparationContinuationNote,
  incrementalActionGuidance,
} from "./action-continuation-guidance.js";

describe("Plan action continuation guidance", () => {
  it("keeps live plan recovery on targeted update patches", () => {
    const guidance = incrementalActionGuidance("update-visual-plan");
    const note = actionPreparationContinuationNote("update-visual-plan");

    expect(guidance).toContain("update-visual-plan");
    expect(guidance).toContain("contentPatches");
    expect(guidance).not.toContain("patch-visual-plan-source");
    expect(note).toContain("contentPatches");
    expect(note).not.toContain("patch-visual-plan-source");
  });

  it("keeps exported source recovery on targeted MDX patches", () => {
    const guidance = incrementalActionGuidance("patch-visual-plan-source");

    expect(guidance).toContain("patch-visual-plan-source");
    expect(guidance).toContain("MDX AST");
    expect(guidance).toContain("replace-file");
    expect(guidance).not.toContain("update-visual-plan");
  });

  it("sends interrupted dashboard saves to id-based mutate-dashboard edits, not JSON-pointer ops", () => {
    const guidance = incrementalActionGuidance("update-dashboard");
    const note = actionPreparationContinuationNote("update-dashboard");

    expect(guidance).toContain("mutate-dashboard");
    expect(guidance).not.toMatch(/incremental `ops`|one at a time/);
    expect(guidance).toContain("do not use `update-dashboard` `ops`");
    expect(note).toContain("mutate-dashboard");
    expect(note).toContain("do not use `update-dashboard` `ops`");
  });
});

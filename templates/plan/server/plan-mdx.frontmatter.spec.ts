import { describe, expect, it } from "vitest";

import { planContentSchema } from "../shared/plan-content.js";
import {
  applyPlanMdxSourcePatches,
  exportPlanContentToMdxFolder,
  type PlanMdxSourcePatch,
} from "./plan-mdx.js";

function exportFolder() {
  return exportPlanContentToMdxFolder({
    title: "Header plan",
    planId: "plan-1",
    content: planContentSchema.parse({
      version: 2,
      title: "Header plan",
      blocks: [
        {
          id: "note",
          type: "callout",
          data: { tone: "info", body: "Before" },
        },
      ],
    }),
  });
}

function headerOf(source: string): string {
  return source.slice(0, source.indexOf("\n---", 4) + 4);
}

const updateNote: PlanMdxSourcePatch = {
  op: "update-component-prop",
  file: "plan.mdx",
  componentId: "note",
  prop: "tone",
  value: "warning",
};

describe("plan source headers", () => {
  it("keeps the header unchanged when a block is patched", async () => {
    const folder = await exportFolder();
    const patched = await applyPlanMdxSourcePatches(folder, [updateNote]);

    expect(patched["plan.mdx"]).toContain('tone="warning"');
    expect(headerOf(patched["plan.mdx"])).toBe(headerOf(folder["plan.mdx"]));
  });
});

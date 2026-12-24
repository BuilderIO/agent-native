import { afterEach, describe, expect, it } from "vitest";

import { planContentSchema } from "../shared/plan-content.js";
import {
  applyPlanMdxSourcePatches,
  exportPlanContentToMdxFolder,
  type PlanMdxSourcePatch,
} from "./plan-mdx.js";

const MARKER = "__planFrontmatterMarker";
const markers = globalThis as Record<string, unknown>;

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

afterEach(() => {
  delete markers[MARKER];
});

describe("plan source headers", () => {
  it.each(["js", "javascript", "coffee", "json"])(
    "treats a ---%s header as text in every source file",
    async (language) => {
      const folder = await exportFolder();
      const header = `---${language}\n{ title: (globalThis.${MARKER} = "ran") }\n---\n\n`;

      for (const file of ["plan.mdx", "canvas.mdx", "prototype.mdx"] as const) {
        await applyPlanMdxSourcePatches(folder, [
          {
            op: "replace-file",
            file,
            content: `${header}<Callout id="note" tone="info">\n\nBefore\n\n</Callout>\n`,
          },
          { ...updateNote, file },
        ]).catch(() => undefined);
        await applyPlanMdxSourcePatches(
          { ...folder, [file]: `${header}${folder["plan.mdx"]}` },
          [{ ...updateNote, file }],
        ).catch(() => undefined);
      }

      expect(markers[MARKER]).toBeUndefined();
    },
  );

  it("keeps the header unchanged when a block is patched", async () => {
    const folder = await exportFolder();
    const patched = await applyPlanMdxSourcePatches(folder, [updateNote]);

    expect(patched["plan.mdx"]).toContain('tone="warning"');
    expect(headerOf(patched["plan.mdx"])).toBe(headerOf(folder["plan.mdx"]));
  });
});

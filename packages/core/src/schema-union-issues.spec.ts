import { describe, expect, it } from "vitest";
import { z } from "zod";

import { defineAction } from "./action.js";
import { flattenUnionIssues } from "./schema-union-issues.js";

const step = z.object({
  kind: z.enum(["step", "other"]),
  items: z.array(z.string()).max(2).optional(),
});
const ref = z.object({
  kind: z.literal("ref"),
  referenceOnly: z.literal(true),
});
const tree = z.object({ nodes: z.array(z.union([step, ref])) });

function describeIssues(input: unknown): string[] {
  const result = tree.safeParse(input);
  if (result.success) return [];
  return flattenUnionIssues(result.error.issues).map(
    (issue) => `${(issue.path ?? []).join(".")}: ${issue.message}`,
  );
}

describe("flattenUnionIssues", () => {
  it("reports the branch whose literal and enum keys matched", () => {
    expect(
      describeIssues({ nodes: [{ kind: "other", items: ["a", "b", "c"] }] }),
    ).toEqual(["nodes.0.items: Too big: expected array to have <=2 items"]);
  });

  it("keeps the union issue when no branch's keys match", () => {
    expect(describeIssues({ nodes: [{}] })).toEqual(["nodes.0: Invalid input"]);
    expect(describeIssues({ nodes: [{ kind: "ref" }] })).toEqual([
      "nodes.0: Invalid input",
    ]);
  });

  it("names the failing field in an action's input error", async () => {
    const action = defineAction({
      description: "Save a tree",
      schema: tree,
      run: async () => ({ ok: true }),
    });
    await expect(
      action.run({ nodes: [{ kind: "step", items: ["a", "b", "c"] }] }),
    ).rejects.toThrow(/nodes\.0\.items: Too big/);
  });
});

import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { commitContainerTurn } from "../server/lib/container-tools.js";
import { settleVisualEditHandoff } from "./send-builder-message.js";

export default defineAction({
  description:
    "Commit and push this turn's changes to a Builder app design's branch and reload its screens. Call it once at the end of every turn that touched the container. If it reports failed, fix the reason and call it again.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    summary: z.string().min(1).describe("One line describing the change."),
    visualEditRevision: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "When this applies a pending visual-edit handoff, its revision from get-visual-edit-pending. It is cleared only if the commit succeeds.",
      ),
  }),
  http: false,
  mcpTool: false,
  outputSchema: z.object({
    status: z.enum(["committed", "nothing_to_commit", "failed"]),
    sha: z.string().optional(),
    reason: z.string().optional(),
    visualEditHandoff: z.enum(["cleared", "stale"]).optional(),
  }),
  run: async ({ designId, summary, visualEditRevision }, ctx) => {
    const result = await commitContainerTurn(designId, summary, ctx);
    const visualEditHandoff =
      visualEditRevision !== undefined && result.status === "committed"
        ? await settleVisualEditHandoff(designId, visualEditRevision)
        : undefined;
    return { ...result, visualEditHandoff };
  },
});

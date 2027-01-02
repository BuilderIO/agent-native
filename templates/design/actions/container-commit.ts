import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  commitContainerTurn,
  isContainerToolsEnabled,
} from "../server/lib/container-tools.js";
import { settleVisualEditHandoff } from "./send-builder-message.js";

export default defineAction({
  description:
    "Commit and push your changes to the branch of the Builder app behind a Design (designId), and reload its screens. Call it once when you finish; without it container changes are not saved. If it reports failed, fix the reason and call it again. Never git push yourself.",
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
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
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

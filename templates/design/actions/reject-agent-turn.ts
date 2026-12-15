import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import "../server/db/index.js";
import { undoAgentTurn } from "../server/lib/undo-turn.js";

export default defineAction({
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  description:
    "Undo the app agent's latest turn on a full-app design's draft. Use when " +
    "the user rejects what the agent just built. For an older turn use " +
    "undo-agent-turn. The agent reverts that turn's commits itself, so wait " +
    "for it to finish before reporting.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    runId: z.string().describe("The latest turn's run id, from list-app-runs."),
  }),
  outputSchema: z.object({
    completed: z.boolean(),
    unconfirmed: z.boolean().optional(),
    error: z.string().optional(),
  }),
  run: ({ designId, runId }, ctx) =>
    undoAgentTurn({ designId, runId, latestOnly: true }, ctx),
});

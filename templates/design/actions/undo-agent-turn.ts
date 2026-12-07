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
    "Ask the app agent to undo one earlier turn on a full-app design's " +
    "draft while keeping the turns after it. Use for any turn that is not the " +
    "latest; for the latest use reject-agent-turn. The agent sorts out the " +
    "overlap itself, so wait for it to finish before reporting.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a fusion app."),
    runId: z.string().describe("The turn to undo, from list-app-runs."),
  }),
  outputSchema: z.object({
    completed: z.boolean(),
    unconfirmed: z.boolean().optional(),
    error: z.string().optional(),
  }),
  run: ({ designId, runId }, ctx) =>
    undoAgentTurn({ designId, runId, latestOnly: false }, ctx),
});

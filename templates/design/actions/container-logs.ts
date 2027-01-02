import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  isContainerToolsEnabled,
  runContainerTool,
  toolResultSchema,
} from "../server/lib/container-tools.js";

const logsResultSchema = toolResultSchema.extend({
  state: z.string(),
  cursor: z.number(),
  dropped: z.number(),
});

export default defineAction({
  description:
    "Read the dev server's recent output and state from the container of the Builder app behind a Design (designId). Pass the returned cursor to read only newer lines.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    stream: z.string().optional(),
    cursor: z.number().int().nonnegative().optional(),
    limit: z.number().int().positive().optional(),
  }),
  readOnly: true,
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
  outputSchema: z.object({
    output: z.string(),
    projectInstructions: z.string().optional(),
    state: z.string(),
    cursor: z.number(),
    dropped: z.number(),
  }),
  run: async ({ designId, ...params }, ctx) => {
    const { result, projectInstructions } = await runContainerTool(
      designId,
      "logs",
      params,
      ctx,
      logsResultSchema,
    );
    return {
      output: result.toolResult,
      state: result.state,
      cursor: result.cursor,
      dropped: result.dropped,
      projectInstructions,
    };
  },
});

import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  isContainerToolsEnabled,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Read a file of the Builder app behind a Design (designId), in its container. path is relative to the app repo root. The first container call of a session also returns the project's own instructions; follow them.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().min(1),
    offset: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("First line to read."),
    limit: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Number of lines to read."),
  }),
  readOnly: true,
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
  outputSchema: containerToolOutputSchema,
  run: async ({ designId, ...params }, ctx) => {
    const { result, projectInstructions } = await runContainerTool(
      designId,
      "read",
      params,
      ctx,
    );
    return { output: result.toolResult, projectInstructions };
  },
});

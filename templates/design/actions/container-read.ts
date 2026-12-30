import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Read a file from a Builder app design's code in its branch container. Paths are relative to the project root. The turn's first container call also returns the project's own instructions; follow them.",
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
  mcpTool: false,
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

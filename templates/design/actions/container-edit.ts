import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Replace exact text in a file of a Builder app design's code in its branch container. oldText must match once unless replaceAll is true; read the file first.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().min(1),
    oldText: z.string().min(1),
    newText: z.string(),
    replaceAll: z.boolean().optional(),
  }),
  http: false,
  mcpTool: false,
  outputSchema: containerToolOutputSchema,
  run: async ({ designId, ...params }, ctx) => {
    const { result, projectInstructions } = await runContainerTool(
      designId,
      "edit",
      params,
      ctx,
    );
    return { output: result.toolResult, projectInstructions };
  },
});

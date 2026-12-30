import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Create or overwrite a file in a Builder app design's code in its branch container. Prefer container-edit for changes to an existing file.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().min(1),
    content: z.string(),
  }),
  http: false,
  mcpTool: false,
  outputSchema: containerToolOutputSchema,
  run: async ({ designId, ...params }, ctx) => {
    const { result, projectInstructions } = await runContainerTool(
      designId,
      "write",
      params,
      ctx,
    );
    return { output: result.toolResult, projectInstructions };
  },
});

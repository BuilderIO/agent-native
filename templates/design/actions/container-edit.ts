import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  isContainerToolsEnabled,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Replace exact text in a file of the Builder app behind a Design (designId), in its container. path is relative to the app repo root. oldText must match once unless replaceAll is true; container-read the file first. Changes are not saved until container-commit.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().min(1),
    oldText: z.string().min(1),
    newText: z.string(),
    replaceAll: z.boolean().optional(),
  }),
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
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

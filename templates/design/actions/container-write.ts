import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  containerToolOutputSchema,
  isContainerToolsEnabled,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Create or overwrite a file of the Builder app behind a Design (designId), in its container. path is relative to the app repo root. Prefer container-edit for existing files. Changes are not saved until container-commit.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    path: z.string().min(1),
    content: z.string(),
  }),
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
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

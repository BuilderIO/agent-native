import { defineAction } from "@agent-native/core/action";
import { nanoid } from "nanoid";
import { z } from "zod";

import {
  callContainerTool,
  containerToolOutputSchema,
  isContainerToolsEnabled,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Run a shell command in the container of the Builder app behind a Design (designId), from the app repo root unless cwd is given. Use it to search code (rg, grep, find), install packages, and run type checks or tests. Can take minutes; timeoutMs caps it at 10 minutes.",
  schema: z.object({
    designId: z.string().describe("Design project ID backed by a Builder app."),
    command: z.string().min(1),
    cwd: z.string().optional(),
    timeoutMs: z
      .number()
      .int()
      .positive()
      .max(10 * 60_000)
      .optional(),
  }),
  http: false,
  mcpTool: true,
  agentDiscoveryAvailable: isContainerToolsEnabled,
  outputSchema: containerToolOutputSchema,
  run: async ({ designId, ...params }, ctx) => {
    const callId = ctx?.toolCallId ?? nanoid();
    ctx?.reportProgress?.({
      message: `running: ${params.command.slice(0, 80)}`,
    });
    const stop = () => {
      callContainerTool(designId, "stop", { callId }, z.unknown(), ctx).catch(
        (error) => console.warn("[design:container-bash] stop failed", error),
      );
    };
    ctx?.signal?.addEventListener("abort", stop, { once: true });
    try {
      const { result, projectInstructions } = await runContainerTool(
        designId,
        "bash",
        { ...params, callId },
        ctx,
      );
      return { output: result.toolResult, projectInstructions };
    } finally {
      ctx?.signal?.removeEventListener("abort", stop);
    }
  },
});

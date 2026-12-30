import { defineAction } from "@agent-native/core/action";
import { nanoid } from "nanoid";
import { z } from "zod";

import {
  callContainerTool,
  containerToolOutputSchema,
  runContainerTool,
} from "../server/lib/container-tools.js";

export default defineAction({
  description:
    "Run a shell command in a Builder app design's branch container, from the project root unless cwd is given. Use it to search the code (grep, rg, find), install packages, and run type checks or tests.",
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
  mcpTool: false,
  outputSchema: containerToolOutputSchema,
  run: async ({ designId, ...params }, ctx) => {
    const callId = ctx?.toolCallId ?? nanoid();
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

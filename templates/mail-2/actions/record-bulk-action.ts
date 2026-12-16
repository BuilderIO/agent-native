import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { recordBulkAction } from "../server/lib/bulk-actions-store.js";

export default defineAction({
  description:
    "Record a bulk cleanup run and the threads it will act on, so the Bulk Actions dialog can list and undo it.",
  schema: z
    .object({
      id: z.string().min(1),
      accountEmail: z.string().email(),
      actionType: z.literal("getMeToZero"),
      query: z.string(),
      threadIds: z.array(z.string().min(1)),
      threadCount: z.number().int().min(0).optional(),
      totalAppliedThreadCount: z.number().int().min(0).optional(),
      status: z
        .enum(["applying", "applied", "reverting", "reverted", "failed"])
        .optional(),
      active: z.boolean().optional(),
    })
    .strict(),
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async (input) => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to record a bulk action.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    return {
      action: await recordBulkAction(owner, {
        id: input.id,
        accountEmail: input.accountEmail,
        actionType: input.actionType,
        query: input.query,
        threadIds: input.threadIds,
        ...(input.threadCount !== undefined
          ? { threadCount: input.threadCount }
          : {}),
        ...(input.totalAppliedThreadCount !== undefined
          ? { totalAppliedThreadCount: input.totalAppliedThreadCount }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      }),
    };
  },
});

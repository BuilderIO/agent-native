import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  listBulkActions,
  updateBulkAction,
} from "../server/lib/bulk-actions-store.js";

export default defineAction({
  description:
    "Advance one recorded bulk action's status (for example applying -> applied) without touching its history window.",
  schema: z
    .object({
      id: z.string().min(1),
      status: z
        .enum(["applying", "applied", "reverting", "reverted", "failed"])
        .optional(),
      active: z.boolean().optional(),
      threadCount: z.number().int().min(0).optional(),
      totalAppliedThreadCount: z.number().int().min(0).optional(),
    })
    .strict(),
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  run: async (input) => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to update a bulk action.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const current = (await listBulkActions(owner)).find(
      (item) => item.id === input.id,
    );
    if (current?.status === "reverted")
      fail("That bulk action was already undone.", {
        errorCode: "bulk_action_reverted",
        statusCode: 409,
      });
    const resumesStalledRun =
      current?.status === "reverting" &&
      input.status === "applying" &&
      input.active === undefined;
    const action = await updateBulkAction(owner, {
      id: input.id,
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
      ...(resumesStalledRun ? { active: true } : {}),
      ...(input.threadCount !== undefined
        ? { threadCount: input.threadCount }
        : {}),
      ...(input.totalAppliedThreadCount !== undefined
        ? { totalAppliedThreadCount: input.totalAppliedThreadCount }
        : {}),
    });
    if (!action)
      fail("That bulk action is no longer in your history.", {
        errorCode: "bulk_action_not_found",
        statusCode: 404,
      });
    return { action };
  },
});

import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  resetSampleThreadTriage,
  SampleThreadStateConflictError,
  updateSampleThreadTriage,
} from "../server/lib/sample-mail-state.js";

const SAMPLE_THREAD_ID = /^sample-(important|other)-\d{3}$/;

const schema = z
  .object({
    threadId: z
      .string()
      .regex(SAMPLE_THREAD_ID)
      .describe("Fictional sample thread ID; real Gmail IDs are rejected."),
    reset: z
      .boolean()
      .default(false)
      .describe(
        "Set true to clear every local override and restore the fixture defaults. Defaults to false.",
      ),
    isUnread: z
      .boolean()
      .optional()
      .describe("Set the local sample thread's unread state."),
    isStarred: z
      .boolean()
      .optional()
      .describe("Set the local sample thread's starred state."),
    isArchived: z
      .boolean()
      .optional()
      .describe("Hide or restore the local sample thread in its split."),
    isMuted: z
      .boolean()
      .optional()
      .describe("Set whether the fictional sample conversation is muted."),
    isTrashed: z
      .boolean()
      .optional()
      .describe("Set whether the fictional sample conversation is in Trash."),
    isSpam: z
      .boolean()
      .optional()
      .describe("Set whether the fictional sample conversation is in Spam."),
    isSnoozed: z
      .boolean()
      .optional()
      .describe("Set whether the sample reminder hides its conversation."),
    labelIds: z
      .array(z.literal("sample-projects"))
      .max(1)
      .optional()
      .describe("Set fictional sample labels."),
    reminderAt: z
      .string()
      .datetime()
      .nullable()
      .optional()
      .describe("Set or clear a reminder for a fictional sample thread."),
  })
  .superRefine((args, context) => {
    const hasPatch =
      args.isUnread !== undefined ||
      args.isStarred !== undefined ||
      args.isArchived !== undefined ||
      args.isMuted !== undefined ||
      args.isTrashed !== undefined ||
      args.isSpam !== undefined ||
      args.reminderAt !== undefined ||
      args.labelIds !== undefined ||
      args.isSnoozed !== undefined;
    if (args.reset && hasPatch) {
      context.addIssue({
        code: "custom",
        message: "Choose reset or set one or more triage fields.",
      });
    } else if (!args.reset && !hasPatch) {
      context.addIssue({
        code: "custom",
        message: "Set at least one triage field or set reset to true.",
      });
    }
  });

export default defineAction({
  description:
    "Set or reset unread, starred, archived, muted, trashed, and spam state for a fictional sample thread. Changes are reversible local app state and never modify Gmail.",
  schema,
  agentTool: true,
  mcpTool: false,
  run: async ({
    threadId,
    reset,
    isUnread,
    isStarred,
    isArchived,
    isMuted,
    isTrashed,
    isSpam,
    reminderAt,
    labelIds,
    isSnoozed,
  }) => {
    if (!getRequestUserEmail()) {
      fail("Sign in to change sample mail state.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    try {
      if (reset) {
        const previous = await resetSampleThreadTriage(threadId);
        const _receipt: WriteReceipt = {
          changed: previous !== null,
          verified: true,
          summary:
            previous === null
              ? "No local triage override existed."
              : "Cleared local sample triage overrides.",
          subject: threadId,
        };
        return {
          threadId,
          reset: true,
          previous,
          _receipt,
        };
      }

      const result = await updateSampleThreadTriage(threadId, {
        isUnread,
        isStarred,
        isArchived,
        isMuted,
        isTrashed,
        isSpam,
        reminderAt,
        labelIds,
        isSnoozed,
      });
      const _receipt: WriteReceipt = {
        changed: true,
        verified: true,
        summary: "Updated local sample triage state.",
        subject: threadId,
      };
      return { threadId, reset: false, ...result, _receipt };
    } catch (error) {
      if (error instanceof SampleThreadStateConflictError) {
        fail(error.message, {
          errorCode: "sample_triage_concurrent_update",
          statusCode: 503,
        });
      }
      throw error;
    }
  },
});

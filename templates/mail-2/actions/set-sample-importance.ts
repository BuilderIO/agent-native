import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { buildSampleInbox } from "../server/lib/inbox-fixtures.js";
import {
  updateSampleSenderSplit,
  SampleThreadStateConflictError,
  updateSampleThreadTriage,
} from "../server/lib/sample-mail-state.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

const SAMPLE_THREAD_ID = /^sample-(important|other)-\d{3}$/;

const threadSchema = z
  .object({
    operation: z
      .literal("move")
      .describe("Move a conversation between the Important and Other splits."),
    scope: z
      .literal("thread")
      .describe("The move targets one conversation, not a whole sender."),
    key: z
      .string()
      .regex(SAMPLE_THREAD_ID)
      .describe("Fictional sample thread ID; real Gmail IDs are rejected."),
    split: z
      .enum(["important", "other"])
      .describe("The split the conversation moves into."),
  })
  .strict();

const schema = z.discriminatedUnion("scope", [
  threadSchema,
  threadSchema.extend({
    scope: z
      .literal("sender")
      .describe("Move sample conversations from one sender."),
    key: z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .describe("Sample sender email address."),
  }),
]);

export default defineAction({
  description:
    "Move fictional sample mail into the Important or Other split by conversation or sender. Local app state only; never modifies Gmail.",
  schema,
  outputSchema: z.union([
    z.object({
      threadId: z.string(),
      split: z.enum(["important", "other"]),
      changed: z.boolean(),
    }),
    z.object({
      sender: z.string(),
      split: z.enum(["important", "other"]),
      changed: z.boolean(),
    }),
  ]),
  agentTool: false,
  mcpTool: false,
  run: async ({ key, scope, split }) => {
    if (!getRequestUserEmail()) {
      fail("Sign in to change sample mail state.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    try {
      if (scope === "sender") {
        if (
          key === SAMPLE_MAIL_ACCOUNT ||
          !buildSampleInbox("inbox").items.some(
            (item) => item.fromEmail.trim().toLowerCase() === key,
          )
        ) {
          fail("No fictional sample sender matches this move.", {
            errorCode: "sample_importance_no_match",
            statusCode: 404,
          });
        }
        const changed = await updateSampleSenderSplit(key, split);
        return { sender: key, split, changed };
      }
      const { previous, current } = await updateSampleThreadTriage(key, {
        split,
      });
      return {
        threadId: key,
        split: current.split ?? split,
        changed: previous?.split !== split,
      };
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

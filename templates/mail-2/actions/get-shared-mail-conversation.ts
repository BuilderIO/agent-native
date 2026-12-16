import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { readSharedConversation } from "../server/lib/shared-conversations.js";
import {
  sharedConversationCommentSchema,
  sharedConversationSnapshotSchema,
  type SharedConversationResult,
} from "../shared/shared-conversation.js";

export default defineAction({
  description:
    "Agent-only. Read a shared conversation by its link token. Needs no sign-in and returns the latest Gmail messages for a thread share, any saved shared draft, and public comments. The result is status found (kind, snapshot, sharedAt, comments), revoked (the owner stopped sharing) or not-found (no such link); it is never an empty conversation.",
  schema: z.object({ token: z.string().min(1).max(128) }).strict(),
  outputSchema: z.discriminatedUnion("status", [
    z.object({
      status: z.literal("found"),
      kind: z.enum(["thread", "draft"]),
      snapshot: sharedConversationSnapshotSchema,
      sharedAt: z.string(),
      comments: z.array(sharedConversationCommentSchema),
    }),
    z.object({ status: z.literal("revoked") }),
    z.object({ status: z.literal("not-found") }),
  ]),
  http: { method: "GET" },
  readOnly: true,
  requiresAuth: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ token }): Promise<SharedConversationResult> => {
    await ensureMail2Database();
    return readSharedConversation(token);
  },
});

import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { sharedConversationLink } from "../server/lib/shared-conversation-link.js";
import { readOwnShare } from "../server/lib/shared-conversations.js";

export default defineAction({
  description:
    "Read whether the signed-in user currently shares a conversation (kind thread, targetId the thread id) or a draft (kind draft, targetId the draft id) by link. Returns shared false, or shared true with the link.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      kind: z.enum(["thread", "draft"]),
      targetId: z.string().min(1).max(512),
    })
    .strict(),
  outputSchema: z.discriminatedUnion("shared", [
    z.object({ shared: z.literal(false) }),
    z.object({
      shared: z.literal(true),
      token: z.string(),
      path: z.string(),
      url: z.string(),
      sharedAt: z.string(),
    }),
  ]),
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, kind, targetId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read sharing.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    const record = await readOwnShare({
      ownerEmail,
      accountEmail,
      kind,
      targetId,
    });
    if (!record) return { shared: false as const };
    return {
      shared: true as const,
      ...sharedConversationLink(record.token),
      sharedAt: record.createdAt,
    };
  },
});

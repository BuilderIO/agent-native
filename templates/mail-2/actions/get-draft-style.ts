import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import {
  DRAFT_STYLE_CANDIDATE_LIMIT,
  DRAFT_STYLE_WINDOW_DAYS,
  draftStyleExamples,
  draftStyleResultSchema,
} from "@agent-native/toolkit/app/house/draft-style";
import { z } from "zod";

import {
  GmailReadError,
  invalidGmailPayload,
  requestGmailJson,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readGmailSentStyleBody } from "../server/lib/gmail-inbox.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

const sentMessageListSchema = z.object({
  messages: z
    .array(z.object({ id: z.string().min(1) }))
    .max(DRAFT_STYLE_CANDIDATE_LIMIT)
    .optional(),
});

export default defineAction({
  description:
    "Get a few recent emails the signed-in user wrote in the selected Mail account, for matching their writing style when drafting a new email or reply. Use examples only as style evidence. An explicit tone or editable writing instruction wins. Empty or unavailable examples mean use a clear, natural tone. Never copy facts or commitments from the examples.",
  schema: z.object({
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Account the draft belongs to. Defaults to the current Mail account.",
      ),
  }),
  outputSchema: draftStyleResultSchema,
  http: { method: "POST" },
  readOnly: true,
  userTurn: "read",
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail }) => {
    const owner = z
      .string()
      .email()
      .safeParse(getRequestUserEmail()?.trim().toLowerCase());
    if (!owner.success)
      fail("Sign in to use writing examples.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const author = owner.data;
    const requested = accountEmail?.trim().toLowerCase();
    if (requested === SAMPLE_MAIL_ACCOUNT) return draftStyleExamples([]);
    try {
      const account =
        requested ?? (await resolveDefaultMailAccount(author)).accountEmail;
      const connection = await requireMail2GmailReadConnection(author, account);
      const earliest = Date.now() - DRAFT_STYLE_WINDOW_DAYS * 86_400_000;
      const sent = invalidGmailPayload(
        sentMessageListSchema,
        await requestGmailJson(connection, "/users/me/messages", {
          q: `in:sent from:${author} newer_than:${DRAFT_STYLE_WINDOW_DAYS}d`,
          maxResults: DRAFT_STYLE_CANDIDATE_LIMIT,
          fields: "messages(id)",
        }),
      );
      const bodies = await Promise.all(
        (sent.messages ?? []).map(({ id }) =>
          readGmailSentStyleBody(connection, id, author, earliest),
        ),
      );
      return draftStyleExamples(bodies);
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      return { status: "unavailable" as const, examples: [] };
    }
  },
});

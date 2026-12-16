import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  hasMail2GmailWriteGrant,
  listMail2GmailConnections,
} from "../server/lib/gmail-connection.js";
import { backfillMailAccountAvatars } from "../server/lib/mail-account-avatar-backfill.js";
import {
  MailConnectionStateSchema,
  mailAccountAvatarUrl,
} from "../shared/mail-connection-state.js";

export const MailConnectionStateInputSchema = z.object({}).strict();

export default defineAction({
  description:
    "Read Gmail accounts connected to this Mail workspace and their access status.",
  schema: MailConnectionStateInputSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async () => {
    if (!getRequestUserEmail()) {
      fail("Sign in to check connected Gmail accounts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    try {
      const connections = await backfillMailAccountAvatars(
        await listMail2GmailConnections(getRequestUserEmail() ?? ""),
      );
      const accounts = connections.map((connection) => {
        if (!connection.accountId?.trim()) {
          throw new GmailReadError(
            "A connected Gmail account is missing its account address.",
            "gmail_invalid_response",
            502,
          );
        }
        const avatarUrl = mailAccountAvatarUrl(connection.config?.avatarUrl);
        return {
          ...(avatarUrl ? { avatarUrl } : {}),
          accountEmail: connection.accountId.trim(),
          ...(connection.id ? { connectionId: connection.id } : {}),
          updatedAt: connection.updatedAt,
          status: connection.status,
          canWrite:
            connection.status === "connected" &&
            hasMail2GmailWriteGrant(connection),
        };
      });

      const parsed = MailConnectionStateSchema.safeParse({
        accounts: onePerMailbox(accounts),
      });
      if (!parsed.success) {
        throw new GmailReadError(
          "A connected Gmail account has an unreadable address or timestamp. Reconnect it and try again.",
          "gmail_invalid_response",
          502,
        );
      }
      return parsed.data;
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});

const STATUS_RANK = {
  connected: 0,
  checking: 1,
  needs_reauth: 2,
  error: 3,
  disabled: 4,
} as const;

function onePerMailbox<
  T extends {
    accountEmail: string;
    status: keyof typeof STATUS_RANK;
    updatedAt?: string | undefined;
  },
>(accounts: T[]): T[] {
  const best = new Map<string, T>();
  for (const account of accounts) {
    const key = account.accountEmail.toLowerCase();
    const held = best.get(key);
    if (!held) {
      best.set(key, account);
      continue;
    }
    const better =
      STATUS_RANK[account.status] - STATUS_RANK[held.status] ||
      (Date.parse(held.updatedAt ?? "") || 0) -
        (Date.parse(account.updatedAt ?? "") || 0);
    if (better < 0) best.set(key, account);
  }
  return [...best.values()];
}

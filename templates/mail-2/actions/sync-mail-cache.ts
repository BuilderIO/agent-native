import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import {
  MailSyncTraversalLimitError,
  readSyncedFolderPage,
  syncMailCache,
} from "../server/lib/mail-cache-sync.js";
import { CalendarMetadataIncompleteError } from "../server/lib/mail-calendar-metadata.js";
import { assertMailLocalFirstEnabled } from "../server/lib/mail-local-first-flag.js";
import { MailSplitSettingsInvalidError } from "../server/lib/mail-split-settings.js";
import { mailSplitAccountEmailSchema } from "../server/lib/mail-split-settings.js";
import { classifyMailSyncConflict } from "../server/lib/mail-sync-conflict.js";
import {
  syncFolderPage,
  syncOlderMailbox,
  syncPendingMailbox,
  syncMailboxIfChanged,
} from "../server/lib/mail-sync-kick.js";
import type {
  MailSyncRequest,
  MailSyncResponse,
} from "../shared/mail-local-types.js";
import { mailboxFolderQueries } from "../shared/mail-provider-query.js";

export const SyncMailCacheInputSchema = z.discriminatedUnion("mode", [
  z
    .object({
      accountEmail: mailSplitAccountEmailSchema,
      mode: z.literal("profile"),
      refresh: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      accountEmail: mailSplitAccountEmailSchema,
      mode: z.literal("page"),
      listId: z
        .string()
        .trim()
        .min(1)
        .max(128)
        .regex(/^[A-Za-z0-9:_-]+$/),
      visibleRowCount: z.number().int().min(1).max(100).optional(),
      loadOlder: z.boolean().optional(),
      pageToken: z.string().min(1).max(16_384).optional(),
    })
    .strict(),
  z
    .object({
      accountEmail: mailSplitAccountEmailSchema,
      mode: z.literal("thread"),
      threadId: z.string().min(1).max(256),
    })
    .strict(),
  z
    .object({
      accountEmail: mailSplitAccountEmailSchema,
      mode: z.literal("calendar-metadata"),
      threadId: z.string().min(1).max(256),
      acceptPending: z.literal(true).optional(),
    })
    .strict(),
  z
    .object({
      accountEmail: mailSplitAccountEmailSchema,
      mode: z.literal("history"),
      startHistoryId: z.string().regex(/^\d{1,32}$/),
      hydrationLimit: z.number().int().min(0).max(8).optional(),
      visibleThreadIds: z.array(z.string().min(1).max(256)).max(100).optional(),
      cachedThreadIds: z.array(z.string().min(1).max(256)).optional(),
      unscoredThreadIds: z
        .array(z.string().min(1).max(256))
        .max(200)
        .optional(),
      pendingThreads: z
        .array(
          z
            .object({
              threadId: z.string().min(1).max(256),
              historyId: z.string().regex(/^\d{1,32}$/),
            })
            .strict(),
        )
        .min(1)
        .max(8)
        .optional(),
      pageToken: z.string().min(1).max(16_384).optional(),
    })
    .strict(),
]);

export default defineAction({
  description:
    "Read one bounded page of Gmail metadata for the signed-in user's local Mail cache. The profile result captures the history cursor before list reads; list membership is evaluated locally.",
  schema: SyncMailCacheInputSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (request, context): Promise<MailSyncResponse> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to sync Mail metadata.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await assertMailLocalFirstEnabled(context);

    try {
      if (request.mode === "profile" && request.refresh)
        await syncMailboxIfChanged({
          ownerEmail,
          accountEmail: request.accountEmail,
        });
      if (request.mode === "page" && mailboxFolderQueries.has(request.listId))
        return await readSyncedFolderPage(
          await syncFolderPage(ownerEmail, request),
        );
      if (request.mode === "page" && request.loadOlder)
        await syncOlderMailbox({
          ownerEmail,
          accountEmail: request.accountEmail,
        });
      if (request.mode === "history" && request.pendingThreads?.length)
        await syncPendingMailbox({
          ownerEmail,
          accountEmail: request.accountEmail,
        });
      return await syncMailCache(ownerEmail, request as MailSyncRequest);
    } catch (error) {
      if (error instanceof CalendarMetadataIncompleteError) {
        fail(error.message, { errorCode: error.errorCode, statusCode: 502 });
      }
      if (
        error instanceof GmailReadError ||
        error instanceof MailSplitSettingsInvalidError ||
        error instanceof MailSyncTraversalLimitError
      ) {
        if (error.statusCode === 409) {
          console.warn(
            JSON.stringify(
              classifyMailSyncConflict(error.errorCode, request.mode),
            ),
          );
        }
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
          ...(error instanceof GmailReadError && error.details
            ? { details: error.details }
            : {}),
        });
      }
      throw error;
    }
  },
});

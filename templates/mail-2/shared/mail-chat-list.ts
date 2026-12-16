import { z } from "zod";

import { MAX_GMAIL_THREADS_PER_OPERATION } from "./gmail-outbox.js";
import { mailPriorityStatusSchema } from "./mail-priority.js";

export const MAIL_CHAT_DEFAULT_LIMIT = 20;
export const MAIL_CHAT_MAX_LIMIT = 50;

export const MAIL_CHAT_COLLECT_DEFAULT_CAP = 1000;
export const MAIL_CHAT_COLLECT_MAX_CAP = 2000;

export const MailChatFolderSchema = z.enum([
  "inbox",
  "all",
  "sent",
  "done",
  "starred",
  "drafts",
]);

export function mailChatThreadUrl(
  threadId: string,
  basePath = "",
  accountEmail?: string,
): string {
  const base =
    basePath && basePath !== "/"
      ? `/${basePath.replace(/^\/+|\/+$/g, "")}`
      : "";
  const account = accountEmail
    ? `&account=${encodeURIComponent(accountEmail)}`
    : "";
  return `${base}/home?thread=${encodeURIComponent(threadId)}${account}`;
}

export const MailChatAutomationSchema = z.enum([
  "automated",
  "personal",
  "unclassified",
]);

export const MailChatThreadSchema = z
  .object({
    threadId: z.string(),
    url: z.string(),
    from: z.object({ name: z.string(), email: z.string() }).strict(),
    subject: z.string(),
    date: z.string(),
    snippet: z.string(),
    unread: z.boolean(),
    starred: z.boolean(),
    important: z.boolean().nullable(),
    automation: MailChatAutomationSchema.optional(),
    priorityReason: z.string().optional(),
    priorityStatus: mailPriorityStatusSchema.optional(),
    labels: z.array(z.string()),
    messageCount: z.number().int(),
  })
  .strict();

export const MailChatCollectedSchema = z
  .object({
    uniqueThreads: z.number().int().nonnegative(),
    unreadThreads: z.number().int().nonnegative(),
    pages: z.number().int().nonnegative(),
    duplicatesDropped: z.number().int().nonnegative(),
    exhausted: z.boolean(),
    capReached: z.boolean(),
    cap: z.number().int().positive(),
  })
  .strict();

export const MailChatResultSchema = z
  .object({
    threadIds: z
      .array(z.string())
      .max(MAX_GMAIL_THREADS_PER_OPERATION)
      .optional()
      .describe(
        "Exact IDs for the collected rows, even if their details are clipped.",
      ),
    status: z.enum([
      "ok",
      "paused",
      "unavailable",
      "not_connected",
      "selection_required",
      "needs_reauth",
    ]),
    priorityStatus: mailPriorityStatusSchema.optional(),
    message: z.string().optional(),
    errorCode: z.string().optional(),
    accountEmail: z.string().optional(),
    accounts: z.array(z.string()).optional(),
    source: z.enum(["mirror", "gmail", "sample"]).optional(),
    /** Epoch ms the cached copy was last refreshed; null for a live read. */
    syncedAt: z.number().nullable().optional(),
    syncedAtIso: z.string().nullable().optional(),
    syncedAtLocal: z.string().optional(),
    stale: z
      .object({ code: z.string(), since: z.number().nullable() })
      .strict()
      .optional(),
    filters: z
      .object({
        folder: MailChatFolderSchema,
        split: z.string().nullable(),
        query: z.string().nullable(),
        splitApplied: z.boolean(),
        /** Mirror search covers subject, sender and snippet, not bodies. */
        searchScope: z.enum(["metadata", "full_text"]),
      })
      .strict()
      .optional(),
    collected: MailChatCollectedSchema.optional(),
    page: z
      .object({
        nextCursor: z.string().nullable(),
        hasMore: z.boolean(),
        /** True only for a fresh, fully hydrated, untruncated final page; false or absent means incomplete or unknown. */
        complete: z.boolean().optional(),
        /** Null means the number of unhydrated results is unknown. */
        unhydratedCount: z.number().int().nonnegative().nullable().optional(),
      })
      .strict()
      .optional(),
    threads: z.array(MailChatThreadSchema).optional(),
    /** Cached copy time when a live read was refused, so the agent can offer it. */
    mirror: z.object({ syncedAt: z.number().nullable() }).strict().optional(),
  })
  .strict();

export type MailChatCollected = z.infer<typeof MailChatCollectedSchema>;
export type MailChatThread = z.infer<typeof MailChatThreadSchema>;
export type MailChatResult = z.infer<typeof MailChatResultSchema>;
export type MailChatFolder = z.infer<typeof MailChatFolderSchema>;

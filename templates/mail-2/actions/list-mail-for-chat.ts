import { createHash } from "node:crypto";

import {
  DEFAULT_TOOL_RESULT_CHARS,
  defineAction,
  fail,
} from "@agent-native/core/action";
import {
  getAppBasePath,
  getRequestTimezone,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import { runAsGmailOpen } from "../server/lib/gmail-call-source.js";
import {
  GmailReadError,
  listGmailInbox,
  resolveGmailInboxConnection,
} from "../server/lib/gmail-inbox.js";
import {
  getGmailSyncMetadata,
  readMailMirrorSyncedAt,
} from "../server/lib/gmail-sync.js";
import {
  buildSampleInbox,
  SAMPLE_OWNER_EMAIL,
} from "../server/lib/inbox-fixtures.js";
import {
  MailChatCursorError,
  queryMailMirror,
} from "../server/lib/mail-chat-list.js";
import { readLastUsedMailAccount } from "../server/lib/mail-last-account.js";
import { writeMailNavigationCommand } from "../server/lib/mail-navigation-command.js";
import { readMailScreenState } from "../server/lib/mail-screen-state.js";
import { readMailSplitSettings } from "../server/lib/mail-split-settings.js";
import { overlaySampleInboxTriage } from "../server/lib/sample-mail-state.js";
import { MAX_GMAIL_THREADS_PER_OPERATION } from "../shared/gmail-outbox.js";
import {
  INBOX_SEARCH_QUERY_MAX_LENGTH,
  INBOX_SPLIT_ID_SCHEMA,
  isDefaultInboxSplitId,
} from "../shared/inbox-threads.js";
import { classifyMailAutomation } from "../shared/mail-automation.js";
import {
  MAIL_CHAT_DEFAULT_LIMIT,
  MAIL_CHAT_COLLECT_DEFAULT_CAP,
  MAIL_CHAT_COLLECT_MAX_CAP,
  MAIL_CHAT_MAX_LIMIT,
  mailChatThreadUrl,
  MailChatAutomationSchema,
  MailChatFolderSchema,
  MailChatResultSchema,
  MailChatThreadSchema,
  type MailChatFolder,
  type MailChatResult,
  type MailChatThread,
} from "../shared/mail-chat-list.js";
import {
  buildMailFilterProposal,
  findSplitCoveringProposal,
  MailFilterProposalSchema,
  type MailFilterProposal,
} from "../shared/mail-filter-proposal.js";
import {
  buildMailFilterSuggestion,
  MailFilterSuggestionSchema,
} from "../shared/mail-filter-suggestion.js";
import type { MailSplitSettings } from "../shared/mail-local-types.js";
import { summarizePriority } from "../shared/mail-priority.js";
import {
  createMailSearchIndex,
  searchMailSearchIndex,
} from "../shared/mail-search-index.js";
import {
  findEquivalentSplitQuery,
  isAiSplitDefinition,
  normalizeSplitQuery,
} from "../shared/mail-split-definition.js";

const FOLDER_QUERY: Record<MailChatFolder, string> = {
  inbox: "in:inbox",
  all: "-in:spam -in:trash",
  sent: "in:sent",
  done: "-in:inbox -in:sent -in:drafts",
  starred: "is:starred",
  drafts: "in:drafts",
};

const NOT_CONNECTED_MESSAGES = {
  not_connected: "No Gmail account is connected to Mail.",
  selection_required:
    "More than one Gmail account is available. For a search across mailboxes, search each listed connected account by calling this action with its accountEmail. Otherwise ask which account to use, then call again with accountEmail.",
  needs_reauth: "This Gmail account needs to be reconnected in Mail settings.",
} as const;

/** Returned while the background sync has not finished a first pass. */
export const MAILBOX_SYNCING_CODE = "mailbox_syncing";

const SYNCING_MESSAGE =
  "Mail is still syncing this mailbox for the first time, so its inbox is not available yet. This is not an empty inbox; try again in a minute. A specific search (query) can still run now. Drafting and sending are unaffected.";

function iso(stamp: number | null): string | null {
  return stamp === null ? null : new Date(stamp).toISOString();
}

// The model misreads offsets (it labelled a UTC stamp "Pacific" an hour off in
// November), so the sync time is also given already formatted in the
// requester's zone, with the zone named.
export function localSyncTime(
  stamp: number,
  timeZone: string | undefined,
): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(stamp));
  if (timeZone) {
    try {
      return format(timeZone);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return format("UTC");
}

type GmailSearchContext = {
  account: string;
  folder: MailChatFolder;
  split: string | undefined;
  query: string | undefined;
};

const GMAIL_CURSOR_PREFIX = "g:v2:";

function gmailSearchContextKey(context: GmailSearchContext): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        context.account.trim().toLowerCase(),
        context.folder,
        context.split ?? "",
        context.query ?? "",
      ]),
    )
    .digest("base64url")
    .slice(0, 16);
}

function parseGmailSearchCursor(
  cursor: string | undefined,
  context: GmailSearchContext,
): {
  offset: number;
  providerCursor: string | undefined;
} {
  if (!cursor) return { offset: 0, providerCursor: undefined };
  if (!cursor.startsWith("g:")) throw new MailChatCursorError();
  const value = cursor.slice(2);
  if (!value.startsWith("v2:")) throw new MailChatCursorError();
  const body = value.slice(3);
  let offset = 0;
  let contextKey: string;
  let providerCursor: string | undefined;
  if (body.startsWith("o")) {
    const offsetSeparator = body.indexOf(":");
    if (offsetSeparator < 2) throw new MailChatCursorError();
    const offsetText = body.slice(1, offsetSeparator);
    if (!/^\d{1,5}$/.test(offsetText)) throw new MailChatCursorError();
    offset = Number.parseInt(offsetText, 10);
    if (!Number.isSafeInteger(offset) || offset > 10000)
      throw new MailChatCursorError();
    const contextSeparator = body.indexOf(":", offsetSeparator + 1);
    if (contextSeparator < offsetSeparator + 2) throw new MailChatCursorError();
    contextKey = body.slice(offsetSeparator + 1, contextSeparator);
    providerCursor = body.slice(contextSeparator + 1) || undefined;
  } else if (body.startsWith("p:")) {
    const contextSeparator = body.indexOf(":", 2);
    if (contextSeparator < 3) throw new MailChatCursorError();
    contextKey = body.slice(2, contextSeparator);
    providerCursor = body.slice(contextSeparator + 1) || undefined;
    if (!providerCursor) throw new MailChatCursorError();
  } else {
    throw new MailChatCursorError();
  }
  if (contextKey !== gmailSearchContextKey(context))
    throw new MailChatCursorError();
  return { offset, providerCursor };
}

function encodeGmailSearchCursor(
  context: GmailSearchContext,
  offset: number,
  providerCursor: string | null,
): string {
  const contextKey = gmailSearchContextKey(context);
  if (offset > 0)
    return `${GMAIL_CURSOR_PREFIX}o${offset}:${contextKey}:${providerCursor ?? ""}`;
  if (!providerCursor) throw new MailChatCursorError();
  return `${GMAIL_CURSOR_PREFIX}p:${contextKey}:${providerCursor}`;
}

/**
 * A typed search the agent asked for (a query, or a folder the mailbox store
 * does not hold). This is the only path here that reads Gmail, and it runs as
 * an explicit open so the request-path guard allows exactly this one read.
 */
async function searchGmail(input: {
  ownerEmail: string;
  account: string;
  folder: MailChatFolder;
  split: string | undefined;
  searchSplit: string | undefined;
  queryText: string | undefined;
  limit: number;
  cursor: string | undefined;
}): Promise<MailChatResult> {
  const {
    ownerEmail,
    account,
    folder,
    split,
    searchSplit,
    queryText,
    limit,
    cursor,
  } = input;
  const filterInboxSplit =
    folder === "inbox" && !!searchSplit && searchSplit !== "inbox";
  const searchQuery = [FOLDER_QUERY[folder], queryText]
    .filter(Boolean)
    .join(" ");
  const searchContext = {
    account,
    folder,
    split: searchSplit === split ? split : JSON.stringify([split, searchSplit]),
    query: queryText,
  };
  const parsedCursor = parseGmailSearchCursor(cursor, searchContext);
  try {
    const live = await runAsGmailOpen("search", () =>
      listGmailInbox({
        ownerEmail,
        accountEmail: account,
        activeSplitId:
          folder === "inbox" ? (searchSplit ?? "important") : "important",
        ...(filterInboxSplit ? { filterInboxSplit } : {}),
        searchQuery,
        ...(parsedCursor.providerCursor
          ? { cursor: parsedCursor.providerCursor }
          : {}),
      }),
    );
    if (
      live.connection.status !== "connected" ||
      (live.connection.accountEmail &&
        live.connection.accountEmail.toLowerCase() !== account)
    ) {
      fail("The Gmail connection changed. Try again.", {
        errorCode: "gmail_connection_unavailable",
        statusCode: 409,
      });
    }
    const windowStart = parsedCursor.offset;
    const windowEnd = windowStart + limit;
    const threads: MailChatThread[] = live.items
      .slice(windowStart, windowEnd)
      .map((item) => ({
        threadId: item.threadId,
        url: mailChatThreadUrl(item.threadId, getAppBasePath(), account),
        from: { name: item.from, email: item.fromEmail },
        subject: item.subject.slice(0, 300),
        date: item.date,
        snippet: item.snippet.slice(0, 240),
        unread: item.isUnread,
        starred: item.isStarred,
        important: filterInboxSplit ? split === "important" : null,
        ...(item.classification ? { automation: item.classification } : {}),
        labels: item.labels.slice(0, 20),
        messageCount: item.messageCount,
      }));
    const providerNext = live.page?.nextCursor ?? null;
    const nextCursor =
      windowEnd < live.items.length
        ? encodeGmailSearchCursor(
            searchContext,
            windowEnd,
            parsedCursor.providerCursor ?? null,
          )
        : providerNext
          ? encodeGmailSearchCursor(searchContext, 0, providerNext)
          : null;
    const unhydratedCount = live.searchHydration?.unhydrated ?? null;
    const hasMore = nextCursor !== null;
    return {
      status: "ok",
      accountEmail: account,
      source: "gmail",
      syncedAt: null,
      syncedAtIso: null,
      ...(live.stale ? { stale: live.stale } : {}),
      filters: {
        folder,
        split: split ?? null,
        query: queryText ?? null,
        splitApplied: !split || folder === "inbox",
        searchScope: "full_text",
      },
      threads,
      page: {
        nextCursor,
        hasMore,
        unhydratedCount,
        complete: !live.stale && !hasMore && unhydratedCount === 0,
      },
    };
  } catch (error) {
    if (
      error instanceof GmailReadError &&
      error.errorCode === "gmail_rate_limited"
    ) {
      return {
        status: "unavailable",
        accountEmail: account,
        errorCode: error.errorCode,
        message:
          "Gmail is throttling searches right now. Try again shortly; this is not an empty result. The notice covers searching only: drafting and sending still work, and the inbox listing (no query) is served from Mail's synced copy.",
      };
    }
    throw error;
  }
}

function scopeSentSearch<
  T extends {
    folder: MailChatFolder;
    split?: string | undefined;
    query?: string | undefined;
  },
>(input: T): T {
  if (input.folder !== "inbox" || input.split || !input.query) return input;
  const terms = input.query.match(/(?:[^\s"]|"[^"]*")+/g) ?? [];
  const rest = terms.filter((term) => !/^in:sent$/i.test(term));
  if (
    rest.length === terms.length ||
    /[(){}|]/.test(input.query) ||
    terms.some((term) => term === "OR" || /^in:inbox$/i.test(term))
  )
    return input;
  return { ...input, folder: "sent", query: rest.join(" ") };
}

const ExistingSplitSchema = z
  .object({ splitId: z.string(), name: z.string() })
  .strict();

const AiFilterStatusSchema = z
  .object({
    status: z.enum(["ok", "not_configured", "failed"]),
    classificationPending: z.boolean(),
    matched: z.number().int().nonnegative(),
  })
  .strict();

type ChatListExtras = {
  filterProposal?: MailFilterProposal;
  suggestions?: ReturnType<typeof buildMailFilterSuggestion>[];
  existingSplit?: z.infer<typeof ExistingSplitSchema>;
  aiFilter?: z.infer<typeof AiFilterStatusSchema>;
};

async function readSettingsQuietly(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailSplitSettings | undefined> {
  try {
    return await readMailSplitSettings(ownerEmail, accountEmail);
  } catch (error) {
    console.warn(
      "[mail2-list-mail-for-chat] split settings unavailable",
      error instanceof Error ? error.name : "unknown",
    );
    return undefined;
  }
}

async function labelForSearchSplit(
  ownerEmail: string,
  accountEmail: string,
  split: string,
): Promise<string | undefined> {
  if (
    split === "inbox" ||
    isDefaultInboxSplitId(split) ||
    /^Label_\d+$/.test(split)
  )
    return split;
  const settings = await readSettingsQuietly(ownerEmail, accountEmail);
  if (!settings) return undefined;
  const matched = matchConfiguredSplit({ settings, split, query: undefined });
  const definition = settings.splits.find(
    ({ externalId }) => externalId === matched?.externalId,
  );
  if (
    !definition ||
    definition.type !== "custom" ||
    definition.aiPrompt ||
    definition.calendarClassification ||
    definition.labelIds.length !== 1
  )
    return undefined;
  const [label] = definition.labelIds;
  if (!label) return undefined;
  const query = normalizeSplitQuery(definition.query);
  // A label mentioned inside a rule need not define membership in that split.
  if (
    query === normalizeSplitQuery(`label:"${label}"`) ||
    query === normalizeSplitQuery(`label:${label}`)
  )
    return label;
  return undefined;
}

function withFilterProposal(
  result: MailChatResult,
  query: string | undefined,
  settings: MailSplitSettings | undefined,
): MailChatResult & ChatListExtras {
  if (result.status !== "ok" || !result.threads) return result;
  const filterProposal = buildMailFilterProposal({
    query: query ?? null,
    threads: result.threads,
  });
  if (!filterProposal) return result;
  if (!settings) return result;
  const existing = findSplitCoveringProposal(filterProposal, settings.splits);
  if (existing)
    return {
      ...result,
      existingSplit: { splitId: existing.externalId, name: existing.name },
    };
  const account = z.string().email().safeParse(result.accountEmail);
  return account.success
    ? {
        ...result,
        filterProposal,
        suggestions: [buildMailFilterSuggestion(filterProposal, account.data)],
      }
    : { ...result, filterProposal };
}

export const NavigatedSplitSchema = z
  .object({
    splitId: z.string(),
    name: z.string(),
    path: z.string(),
  })
  .strict();

export type NavigatedSplit = z.infer<typeof NavigatedSplitSchema>;

export function matchConfiguredSplit(input: {
  settings: MailSplitSettings;
  split: string | undefined;
  query: string | undefined;
}): { externalId: string; name: string } | undefined {
  const enabled = input.settings.splits.filter(
    (split) =>
      !split.isDisabled &&
      (split.type === "custom" || split.type === "reminders"),
  );
  if (input.split) {
    const wanted = input.split.trim();
    const byId = enabled.find(
      (split) => split.externalId === wanted || split.id === wanted,
    );
    if (byId) return { externalId: byId.externalId, name: byId.name };
    const foldedName = wanted.toLowerCase();
    const byName = enabled.find(
      (split) => split.name.toLowerCase() === foldedName,
    );
    if (byName) return { externalId: byName.externalId, name: byName.name };
    return undefined;
  }
  if (input.query) {
    const matched = findEquivalentSplitQuery(input.query, enabled);
    if (matched) return { externalId: matched.externalId, name: matched.name };
    const domain = /^from:([a-z0-9-]+)\.([a-z0-9.-]+)$/i.exec(
      input.query.trim(),
    );
    if (domain) {
      const name = domain[1]!.toLowerCase();
      const senderDomain = `${domain[1]}.${domain[2]}`.toLowerCase();
      const named = enabled.find(
        (split) =>
          split.name.trim().toLowerCase() === name &&
          new RegExp(
            `^from:[^\\s@]+@${senderDomain.replace(/\./g, "\\.")}$`,
            "i",
          ).test(split.query.trim()),
      );
      if (named) return { externalId: named.externalId, name: named.name };
    }
  }
  return undefined;
}

function splitDestinationPath(
  externalId: string,
  accountEmail: string,
): string {
  const params = new URLSearchParams({
    destination: "mail",
    split: externalId,
    account: accountEmail,
  });
  return `/home?${params.toString()}`;
}

async function navigateToSplit(
  externalId: string,
  accountEmail: string,
): Promise<string | null> {
  const path = splitDestinationPath(externalId, accountEmail);
  const written = await writeMailNavigationCommand(
    {
      view: "mail",
      splitId: externalId,
      accountEmail,
      path,
      _writeId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
    true,
  );
  return written ? path : null;
}

async function withNavigatedSplit(
  result: MailChatResult & ChatListExtras,
  input: { split: string | undefined; query: string | undefined },
  settings: MailSplitSettings | undefined,
): Promise<MailChatResult & ChatListExtras & { navigated?: NavigatedSplit }> {
  if (result.status !== "ok" || !result.accountEmail || !settings)
    return result;
  const matched = matchConfiguredSplit({
    settings,
    split: input.split,
    query: input.query,
  });
  if (!matched) return result;
  try {
    const path = await navigateToSplit(matched.externalId, result.accountEmail);
    if (!path) return result;
    return {
      ...result,
      navigated: {
        splitId: matched.externalId,
        name: matched.name,
        path,
      },
    };
  } catch {
    return result;
  }
}

const AGENT_CALLERS = new Set(["tool", "mcp", "webmcp", "a2a"]);
const COMPACT_SNIPPET_CHARS = 165;

const CompactThreadSchema = z
  .object({
    threadId: z.string(),
    url: z.string(),
    from: z.string(),
    subject: z.string(),
    date: z.string(),
    snippet: z.string().optional(),
    unread: z.boolean(),
    important: z.boolean().optional(),
    automation: MailChatAutomationSchema,
    priorityReason: z.string().optional(),
    starred: z.literal(true).optional(),
    hasDraft: z.literal(true).optional(),
    messageCount: z.number().int().optional(),
  })
  .strict();

type CompactThread = z.infer<typeof CompactThreadSchema>;

function compactThread(thread: MailChatThread): CompactThread {
  const { name, email } = thread.from;
  const snippet =
    thread.snippet.length > COMPACT_SNIPPET_CHARS
      ? `${thread.snippet
          .slice(0, COMPACT_SNIPPET_CHARS - 1)
          .replace(/[\uD800-\uDBFF]$/u, "")
          .trimEnd()}…`
      : thread.snippet;
  return {
    threadId: thread.threadId,
    url: thread.url,
    from: name && name !== email ? `${name} <${email}>` : email,
    subject: thread.subject,
    date: thread.date,
    ...(snippet ? { snippet } : {}),
    unread: thread.unread,
    automation:
      thread.automation ??
      classifyMailAutomation({ labelIds: thread.labels, fromEmail: email }),
    ...(thread.important === null ? {} : { important: thread.important }),
    ...(thread.priorityReason ? { priorityReason: thread.priorityReason } : {}),
    ...(thread.starred ? { starred: true } : {}),
    ...(thread.labels.includes("DRAFT") ? { hasDraft: true } : {}),
    ...(thread.messageCount > 1 ? { messageCount: thread.messageCount } : {}),
  };
}

type ListedMail = Omit<MailChatResult, "threads"> &
  ChatListExtras & {
    navigated?: NavigatedSplit;
    format?: "compact";
    threads?: (MailChatThread | CompactThread)[] | undefined;
  };

function fitToCaller(result: ListedMail, maxChars: number): ListedMail {
  const { threads = [], ...metadata } = result;
  if (JSON.stringify(result).length <= maxChars) return result;
  const cutTo = (shown: number): ListedMail => {
    const retry = shown
      ? ` For every row, call again with the same inputs${result.collected ? " but collectAll false" : ""} and limit ${Math.min(shown, MAIL_CHAT_MAX_LIMIT)}, then follow page.nextCursor.`
      : "";
    const notice = `...[truncated: only the first ${shown} of ${threads.length} threads fit, so this list is partial.${retry}]`;
    return {
      ...metadata,
      message: [metadata.message, notice].filter(Boolean).join(" "),
      page: {
        ...metadata.page,
        nextCursor: null,
        hasMore: result.collected ? (metadata.page?.hasMore ?? false) : true,
        complete: false,
      },
      threads: threads.slice(0, shown),
    };
  };
  let low = 0;
  let high = Math.max(threads.length - 1, 0);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (JSON.stringify(cutTo(middle)).length <= maxChars) low = middle;
    else high = middle - 1;
  }
  return cutTo(low);
}

// Agent-only: the chat's inbox read; the UI reads the same store through its local store.
export default defineAction({
  description:
    'List recent mail threads as metadata only, never bodies. For an automated-only archive, use the compact rows and select only automation: "automated" in the requested scope. Mail classifies automation separately from priority, using existing mail metadata. Personal and unclassified rows stay in the inbox even when the sender or subject sounds automated. For “what came in today?” or a recent inbox catch-up, start with { folder: "inbox", query: "is:unread", collectAll: true } in the relevant mailbox, across all splits and without a date filter. When today has no arrivals in the user’s time zone or the unread inbox is a small backlog over recent days, summarize the whole unread inbox. An unread-only result cannot establish that nothing arrived today; check today’s arrivals without the unread filter before making that claim. Report total unread, human, and automated thread counts across that full set, and keep the automated thread IDs for a follow-up. Honor any explicit date-only restriction. If rows are clipped, fetch the remaining pages before counting or acting on the full set. If coverage is still partial, report it. An agent call gets compact rows: threadId, url, from (name and address), subject, date, snippet, unread, automation, and important when the source knows it. priorityReason (set once the thread is scored; the top-level priorityStatus covers the whole list), starred, hasDraft (the conversation holds an unsent draft, so its latest text may not be received mail) and messageCount (above 1) appear only when they apply. Compact rows already carry what a summary of the list needs and the threadId that navigate needs to open a reply, so do not read the thread first for those. Use read-mail-thread only when the answer or reply depends on the full body or headers, and format full only when you need labels. When page.complete is false, the list is partial: read message and say so. Every row carries a url that opens that conversation; link each named thread on its subject. For a curated list use the links returned by navigate({ customView }) instead of these row links. Use it for questions like what is in my inbox, anything urgent, emails from a sender or about a topic. Use navigate({ customView }) for curated sender or topic answers, When asked to open full search results, follow this action with navigate({ searchQuery: query }). Notifications from a service the user names (GitHub, Linear, Jira and the like) are mail from that service: search them here with query, for example from:github.com, rather than asking for a connector. The inbox is served from Mail\'s synced copy (source mirror); do not mention the sync time unless the user asks how fresh the inbox is (when asked, quote syncedAtLocal only if it is in the user\'s time zone, otherwise describe relative age and never quote UTC). A query the synced copy cannot answer, or a folder other than inbox, runs a Gmail search (source gmail). When the result has filterProposal, end the turn with suggest-follow-ups whose first chip uses exactly filterProposal.label and filterProposal.prompt. A mailbox still on its first sync returns status unavailable with errorCode mailbox_syncing instead of an empty list; that is about reading only, so drafts and sends are still worth trying. While the Mail screen shows the fictional sample inbox, it lists those sample threads with source sample instead of not_connected.',
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .optional()
        .describe(
          "Connected Gmail account. For a sender, topic, or cross-account search, omit this first; if several accounts are available, repeat the search once per listed account with its accountEmail. For a plain inbox listing, omission uses the current Mail account.",
        ),
      folder: MailChatFolderSchema.default("inbox").describe(
        "Where to look. Use inbox with split for Inbox, Important, and Other comparisons. Use all for a mailbox-wide search, including archived conversations.",
      ),
      split: INBOX_SPLIT_ID_SCHEMA.optional().describe(
        "Inbox split: important, other, or a custom split ID. Inbox folder only.",
      ),
      query: z
        .string()
        .trim()
        .max(INBOX_SEARCH_QUERY_MAX_LENGTH)
        .optional()
        .describe(
          "Gmail-style search, for example from:github.com newer_than:7d, is:unread, invoice.",
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(MAIL_CHAT_MAX_LIMIT)
        .default(MAIL_CHAT_DEFAULT_LIMIT)
        .describe(`Threads to return, up to ${MAIL_CHAT_MAX_LIMIT}.`),
      cursor: z
        .string()
        .max(16_384)
        .optional()
        .describe(
          "Opaque cursor from the previous result; keep the other inputs unchanged.",
        ),
      collectAll: z
        .boolean()
        .optional()
        .describe(
          "Use whenever the user says all, every or each (for example all unread emails). Pages through the results, deduplicates by thread ID and reports coverage in collected. A bounded result can include a threadIds array before the rows. If IDs or row details are needed and clipped, repeat the same search with collectAll false and follow cursors in small pages.",
        ),
      maxThreads: z
        .number()
        .int()
        .min(1)
        .max(MAIL_CHAT_COLLECT_MAX_CAP)
        .optional()
        .describe(
          `collectAll only: stop after this many unique threads (default ${MAIL_CHAT_COLLECT_DEFAULT_CAP}, max ${MAIL_CHAT_COLLECT_MAX_CAP}). When collected.capReached is true, say the list is partial.`,
        ),
      format: z
        .enum(["compact", "full"])
        .optional()
        .describe(
          "Omit for compact rows. full adds labels and each thread's priorityStatus.",
        ),
    })
    .strict(),
  outputSchema: MailChatResultSchema.omit({ threads: true }).extend({
    format: z.literal("compact").optional(),
    filterProposal: MailFilterProposalSchema.optional(),
    suggestions: z.array(MailFilterSuggestionSchema).max(1).optional(),
    navigated: NavigatedSplitSchema.optional(),
    existingSplit: ExistingSplitSchema.optional(),
    aiFilter: AiFilterStatusSchema.optional(),
    threads: z
      .array(z.union([MailChatThreadSchema, CompactThreadSchema]))
      .optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  // Mail's external catalog is curated (the send/draft actions opt in), so a
  // read must opt in too or external agents never see it.
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  userTurn: "read",
  persistInBrowser: false,
  run: async ({ format, ...rawInput }, ctx) => {
    const input = scopeSentSearch(rawInput);
    const queryText = input.query?.trim() || undefined;
    const listed = input.collectAll
      ? await collectAllPages(input)
      : await listMail(input);
    const ownerEmail = getRequestUserEmail();
    const settings =
      listed.status === "ok" && listed.accountEmail && ownerEmail
        ? await readSettingsQuietly(ownerEmail, listed.accountEmail)
        : undefined;
    const base = withFilterProposal(listed, queryText, settings);
    if (base.status === "ok" && base.source === "mirror") {
      base.priorityStatus = summarizePriority(
        (base.threads ?? []).map(
          (thread) => thread.priorityStatus ?? "pending",
        ),
      );
    }
    const result = await withNavigatedSplit(
      base,
      { split: input.split, query: queryText },
      settings,
    );
    const agentCall =
      ctx?.maxResultChars !== undefined || AGENT_CALLERS.has(ctx?.caller ?? "");
    const compact = (format ?? (agentCall ? "compact" : "full")) === "compact";
    const { threads, ...metadata } = result;
    const maxChars = ctx?.maxResultChars;
    const threadIds =
      metadata.status === "ok" &&
      metadata.collected &&
      threads?.length &&
      threads.length <= MAX_GMAIL_THREADS_PER_OPERATION
        ? threads.map(({ threadId }) => threadId)
        : undefined;
    const identifiers =
      threadIds &&
      JSON.stringify(threadIds).length <=
        (maxChars === undefined ? 4_096 : Math.min(4_096, maxChars / 4))
        ? { threadIds }
        : {};
    const listing: ListedMail =
      compact && threads
        ? {
            ...identifiers,
            ...metadata,
            format: "compact",
            threads: threads.map(compactThread),
          }
        : { ...identifiers, ...metadata, threads };
    return agentCall
      ? fitToCaller(listing, maxChars ?? DEFAULT_TOOL_RESULT_CHARS)
      : listing;
  },
});

const MAX_COLLECT_PAGES = 200;

async function collectAllPages(
  input: Parameters<typeof listMail>[0] & { maxThreads?: number | undefined },
): Promise<MailChatResult> {
  const cap = input.maxThreads ?? MAIL_CHAT_COLLECT_DEFAULT_CAP;
  const seen = new Map<string, MailChatThread>();
  const cursors = new Set(input.cursor ? [input.cursor] : []);
  let cursor = input.cursor;
  let pages = 0;
  let duplicatesDropped = 0;
  let unhydratedCount: number | null = 0;
  let complete = true;
  let last: MailChatResult | undefined;
  let failure: MailChatResult | undefined;
  let stalled = false;
  for (;;) {
    const limit = Math.min(MAIL_CHAT_MAX_LIMIT, cap - seen.size);
    const page = await listMail({ ...input, limit, cursor });
    if (page.status !== "ok") {
      if (!last) return page;
      stalled = true;
      failure = page;
      break;
    }
    last = page;
    pages += 1;
    unhydratedCount =
      unhydratedCount === null || page.page?.unhydratedCount === null
        ? null
        : unhydratedCount + (page.page?.unhydratedCount ?? 0);
    if (page.stale || (page.page?.complete === false && !page.page.hasMore))
      complete = false;
    for (const item of page.threads ?? []) {
      if (seen.has(item.threadId)) duplicatesDropped += 1;
      else seen.set(item.threadId, item);
    }
    const next = page.page?.nextCursor ?? null;
    if (next === null) {
      cursor = undefined;
      if (page.page?.hasMore === true) {
        stalled = true;
        failure = {
          status: "unavailable",
          errorCode: "mail_cursor_missing",
          message:
            "Mail reported more results but returned no cursor to continue. The list is partial; run the request again.",
        };
      }
      break;
    }
    if (cursors.has(next)) {
      cursor = undefined;
      stalled = true;
      failure = {
        status: "unavailable",
        errorCode: "mail_cursor_repeated",
        message:
          "Mail repeated a page cursor before the list was complete. The list is partial; run the request again.",
      };
      break;
    }
    cursors.add(next);
    cursor = next;
    if (seen.size >= cap || pages >= MAX_COLLECT_PAGES) break;
  }
  const threads = [...seen.values()];
  const exhausted = !cursor && !stalled && last.page?.hasMore !== true;
  const capReached = !exhausted && !stalled;
  const base = last;
  const summary: MailChatResult = { ...last };
  delete summary.threads;
  delete summary.page;
  delete summary.collected;
  return {
    ...summary,
    ...(failure
      ? {
          status: failure.status,
          ...(failure.message !== undefined
            ? { message: failure.message }
            : {}),
          ...(failure.errorCode !== undefined
            ? { errorCode: failure.errorCode }
            : {}),
        }
      : {}),
    collected: {
      uniqueThreads: threads.length,
      unreadThreads: threads.filter((item) => item.unread).length,
      pages,
      duplicatesDropped,
      exhausted,
      capReached,
      cap,
    },
    page: {
      ...base.page,
      nextCursor: exhausted ? null : (cursor ?? null),
      hasMore: !exhausted,
      ...(base.page?.complete !== undefined
        ? {
            complete: exhausted && complete && unhydratedCount === 0,
            unhydratedCount,
          }
        : {}),
    },
    threads,
  };
}

const AI_FILTER_MESSAGES = {
  pending:
    "This AI filter is still classifying the mailbox, so the matches listed are the ones decided so far, not an empty or final result. Say it is still working.",
  not_configured:
    "This AI filter could not be run just now (no AI decision provider answered for this account). The threads listed are only ones already classified; do not say the split is empty or tell the user to connect Builder.",
  failed:
    "This AI filter hit an error while classifying. The threads listed are only ones already classified; offer to retry rather than calling the split empty.",
} as const;

async function listAiSplitThreads(input: {
  ownerEmail: string;
  account: string;
  split: string;
  limit: number;
  cursor: string | undefined;
  syncedAt: number;
}): Promise<(MailChatResult & ChatListExtras) | undefined> {
  const { ownerEmail, account, split, limit, cursor, syncedAt } = input;
  const settings = await readSettingsQuietly(ownerEmail, account);
  if (!settings) return undefined;
  const matched = matchConfiguredSplit({ settings, split, query: undefined });
  const definition = matched
    ? settings.splits.find((entry) => entry.externalId === matched.externalId)
    : undefined;
  if (!matched || !isAiSplitDefinition(definition)) return undefined;
  const offset = cursor?.startsWith("a:") ? Number(cursor.slice(2)) : 0;
  if (!Number.isInteger(offset) || offset < 0) throw new MailChatCursorError();
  const { evaluateAiSplitBatch } =
    await import("../server/lib/mail-ai-split.js");
  const batch = await evaluateAiSplitBatch({
    ownerEmail,
    accountEmail: account,
    splitId: matched.externalId,
    offset,
    batchSize: limit,
  });
  const pending = batch.classificationPending === true;
  const aiStatus = batch.aiStatus;
  const message = pending
    ? AI_FILTER_MESSAGES.pending
    : aiStatus === "not_configured"
      ? AI_FILTER_MESSAGES.not_configured
      : aiStatus === "failed"
        ? AI_FILTER_MESSAGES.failed
        : undefined;
  return {
    status: "ok",
    ...(message ? { message } : {}),
    accountEmail: account,
    source: "mirror",
    syncedAt,
    syncedAtIso: iso(syncedAt),
    syncedAtLocal: localSyncTime(syncedAt, getRequestTimezone()),
    filters: {
      folder: "inbox",
      split: matched.externalId,
      query: null,
      splitApplied: true,
      searchScope: "metadata",
    },
    threads: batch.matchedItems.map((item) => ({
      threadId: item.threadId,
      url: mailChatThreadUrl(item.threadId, getAppBasePath(), account),
      from: { name: item.from, email: item.fromEmail },
      subject: item.subject.slice(0, 300),
      date: item.date,
      snippet: item.snippet.slice(0, 240),
      unread: item.isUnread,
      starred: item.isStarred,
      important: null,
      labels: item.labels.slice(0, 20),
      messageCount: item.messageCount,
    })),
    page: {
      nextCursor: batch.nextOffset === null ? null : `a:${batch.nextOffset}`,
      hasMore: batch.hasMore,
      complete: !pending && aiStatus === "ok" && !batch.hasMore,
    },
    aiFilter: {
      status: aiStatus,
      classificationPending: pending,
      matched: batch.totalCandidates,
    },
  };
}

function sampleFolderMatcher(
  folder: MailChatFolder,
): (item: { labels: string[]; fromEmail: string }) => boolean {
  switch (folder) {
    case "done":
      return ({ labels }) =>
        ["INBOX", "DRAFT", "SPAM", "TRASH"].every(
          (label) => !labels.includes(label),
        );
    case "all":
      return ({ labels }) =>
        !labels.includes("SPAM") && !labels.includes("TRASH");
    case "sent":
      return ({ fromEmail }) => fromEmail === SAMPLE_OWNER_EMAIL;
    case "starred":
      return ({ labels }) => labels.includes("STARRED");
    case "drafts":
      return ({ labels }) => labels.includes("DRAFT");
    case "inbox":
      return () => true;
  }
}

const SAMPLE_FOLDER_LABELS: Record<MailChatFolder, string> = {
  inbox: "the fictional sample inbox",
  all: "the fictional sample mailbox",
  sent: "the fictional sample Sent folder",
  done: "the fictional sample Done folder",
  starred: "the fictional sample Starred folder",
  drafts: "the fictional sample Drafts folder",
};

async function listSampleMail(input: {
  folder: MailChatFolder;
  split: string | undefined;
  visibleSplit: string | undefined;
  query: string | undefined;
  limit: number;
  cursor: string | undefined;
}): Promise<MailChatResult> {
  const query = input.query?.trim();
  const screenSplit =
    input.visibleSplit === "inbox" || isDefaultInboxSplitId(input.visibleSplit)
      ? input.visibleSplit
      : "important";
  const nonInboxFolder = input.folder !== "inbox";
  const splitId =
    input.split ?? (query || nonInboxFolder ? "inbox" : screenSplit);
  const inbox = await overlaySampleInboxTriage(buildSampleInbox(splitId), {
    includeAllSplits: nonInboxFolder,
  });
  const items = inbox.items.filter(sampleFolderMatcher(input.folder));
  const matched = query
    ? searchMailSearchIndex(createMailSearchIndex(items), query, Date.now(), [
        SAMPLE_OWNER_EMAIL,
      ])
    : items;
  let offset = 0;
  if (input.cursor) {
    if (!input.cursor.startsWith("s:")) throw new MailChatCursorError();
    offset = Number(input.cursor.slice(2));
    if (!Number.isInteger(offset) || offset < 0)
      throw new MailChatCursorError();
  }
  const page = matched.slice(offset, offset + input.limit);
  const nextOffset = offset + page.length;
  const hasMore = nextOffset < matched.length;
  const splitSummary = inbox.splits
    .map((split) => `${split.total} ${split.name}`)
    .join(", ");
  const coverage =
    query && (input.folder === "inbox" || input.folder === "all")
      ? " This search covers both Important and Other."
      : "";
  const scope =
    input.folder === "inbox"
      ? `the fictional sample inbox: ${splitSummary}`
      : SAMPLE_FOLDER_LABELS[input.folder];
  return {
    status: "ok",
    source: "sample",
    message: `Mail is showing ${scope}.${coverage}`,
    filters: {
      folder: input.folder,
      split: splitId,
      query: input.query ?? null,
      splitApplied: true,
      searchScope: "metadata",
    },
    threads: page.map((item) => ({
      threadId: item.threadId,
      url: `${mailChatThreadUrl(item.threadId, getAppBasePath())}&sample=1&split=${encodeURIComponent(splitId)}`,
      from: { name: item.from, email: item.fromEmail },
      subject: item.subject,
      date: item.date,
      snippet: item.snippet,
      unread: item.isUnread,
      starred: item.isStarred,
      important: item.labels.includes("SPLIT_IMPORTANT"),
      labels: item.labels,
      messageCount: item.messageCount,
    })),
    page: {
      nextCursor: hasMore ? `s:${nextOffset}` : null,
      hasMore,
    },
  };
}

async function listMail({
  accountEmail,
  folder,
  split,
  query,
  limit,
  cursor,
}: {
  accountEmail?: string | undefined;
  folder: MailChatFolder;
  split?: string | undefined;
  query?: string | undefined;
  limit: number;
  cursor?: string | undefined;
}): Promise<MailChatResult> {
  {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read mail.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const queryText = query?.trim() || undefined;
    if (split && folder !== "inbox") {
      fail("A split applies to the inbox folder only.", {
        errorCode: "invalid_input",
        statusCode: 400,
      });
    }

    try {
      const navigation = await readMailScreenState("navigation");
      const routeAccountEmail =
        typeof navigation?.accountEmail === "string"
          ? navigation.accountEmail.trim() || undefined
          : undefined;
      const selectedAccountEmail =
        accountEmail ?? (queryText ? undefined : routeAccountEmail);
      if (
        navigation?.sample === true &&
        (!selectedAccountEmail || selectedAccountEmail === SAMPLE_OWNER_EMAIL)
      ) {
        const visibleSplit =
          split ??
          (typeof navigation.splitId === "string"
            ? navigation.splitId
            : undefined);
        if (
          folder === "inbox" &&
          visibleSplit !== undefined &&
          visibleSplit !== "inbox" &&
          !isDefaultInboxSplitId(visibleSplit)
        ) {
          fail("The sample mailbox only has the Important and Other splits.", {
            errorCode: "invalid_input",
            statusCode: 400,
          });
        }
        return await listSampleMail({
          folder,
          split,
          visibleSplit: folder === "inbox" ? visibleSplit : undefined,
          query: queryText,
          limit,
          cursor,
        });
      }
      // Only the caller's own connections are ever resolved; a remembered
      // account that is no longer theirs falls into selection_required.
      const remembered =
        selectedAccountEmail || queryText
          ? undefined
          : await readLastUsedMailAccount(ownerEmail)
              .then((value) => value.accountEmail ?? undefined)
              .catch(() => undefined);
      const wanted = selectedAccountEmail ?? remembered;
      const resolution = await resolveGmailInboxConnection({
        ownerEmail,
        ...(wanted ? { accountEmail: wanted } : {}),
        activeSplitId: "important",
      });
      if ("result" in resolution) {
        const connection = resolution.result.connection;
        if (connection.status === "connected") {
          fail("The Gmail connection could not be resolved.", {
            errorCode: "gmail_connection_unavailable",
            statusCode: 409,
          });
        }
        return {
          status: connection.status,
          message: NOT_CONNECTED_MESSAGES[connection.status],
          ...(connection.status === "not_connected"
            ? {}
            : {
                accounts: connection.accounts
                  .filter(
                    (account) =>
                      connection.status !== "selection_required" ||
                      account.status === "connected",
                  )
                  .map((account) => account.email),
              }),
        };
      }
      const account = resolution.connection.accountId.trim().toLowerCase();
      // A typed search (query) or a folder the store does not hold may read
      // Gmail; a plain inbox listing never does.
      const isSearch = Boolean(queryText) || folder !== "inbox";
      const searchSplit =
        queryText && split
          ? await labelForSearchSplit(ownerEmail, account, split)
          : split;
      if (queryText && split && !searchSplit) {
        if (cursor) throw new MailChatCursorError();
        return {
          status: "unavailable",
          accountEmail: account,
          errorCode: "mail_search_split_unavailable",
          message: "Mail cannot verify this split’s membership for search.",
        };
      }
      const search = () =>
        searchGmail({
          ownerEmail,
          account,
          folder,
          split,
          searchSplit,
          queryText,
          limit,
          cursor,
        });

      if (cursor?.startsWith("g:")) {
        if (!isSearch) throw new MailChatCursorError();
        return await search();
      }
      if (folder !== "inbox") {
        if (cursor) throw new MailChatCursorError();
        return await search();
      }

      // The inbox: the synced store answers. No Gmail call on this path.
      const syncedAt = await readMailMirrorSyncedAt(ownerEmail, account);
      if (
        split &&
        split !== "inbox" &&
        split !== "important" &&
        split !== "other" &&
        syncedAt !== null &&
        !queryText
      ) {
        const ai = await listAiSplitThreads({
          ownerEmail,
          account,
          split,
          limit,
          cursor,
          syncedAt,
        });
        if (ai) return ai;
      }
      if (syncedAt === null) {
        if (cursor) throw new MailChatCursorError();
        if (queryText) return await search();
        return {
          status: "unavailable",
          accountEmail: account,
          errorCode: MAILBOX_SYNCING_CODE,
          message: SYNCING_MESSAGE,
          mirror: { syncedAt: null },
        };
      }
      const mirror = await queryMailMirror({
        ownerEmail,
        accountEmail: account,
        split: searchSplit === "inbox" ? undefined : searchSplit,
        query: queryText,
        limit,
        cursor,
      });
      if (mirror.ok) {
        const syncMetadata = queryText
          ? await getGmailSyncMetadata({
              ownerEmail,
              accountEmail: account,
            })
          : undefined;
        const coverageComplete = syncMetadata?.coverage === "complete";
        const authoritative =
          !queryText ||
          Boolean(cursor) ||
          (coverageComplete && (!mirror.hasText || mirror.threads.length > 0));
        if (authoritative) {
          const freshAt = mirror.syncedAt ?? syncedAt;
          return {
            status: "ok",
            accountEmail: account,
            source: "mirror",
            syncedAt: freshAt,
            syncedAtIso: iso(freshAt),
            syncedAtLocal: localSyncTime(freshAt, getRequestTimezone()),
            filters: {
              folder,
              split: split ?? null,
              query: queryText ?? null,
              splitApplied: true,
              searchScope: "metadata",
            },
            threads: mirror.threads,
            page: {
              nextCursor: mirror.nextCursor,
              hasMore: mirror.nextCursor !== null,
            },
          };
        }
      }
      if (cursor) throw new MailChatCursorError();
      // Only a typed search reaches here: an empty query always parses and is
      // always authoritative.
      return await search();
    } catch (error) {
      if (
        !(
          error instanceof GmailReadError ||
          error instanceof MailChatCursorError
        )
      )
        throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...("details" in error && error.details
          ? { details: error.details }
          : {}),
      });
    }
  }
}

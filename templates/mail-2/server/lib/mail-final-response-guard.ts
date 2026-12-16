import { splitAgentKitMessageContext } from "@agent-native/agentkit/chat-context";
import type {
  AgentLoopFinalResponseGuard,
  AgentLoopFinalResponseGuardContext,
} from "@agent-native/core/server";

import { MAIL_CHAT_MAX_LIMIT } from "../../shared/mail-chat-list.js";
import { archiveReviewSchema } from "../../shared/mail-pending-change.js";

const INTERNAL_MAIL_TERMS =
  /\b(?:splitApplied|collectAll|maxThreads|capReached|nextCursor|nextPageToken|duplicatesDropped|uniqueThreads|unhydratedCount|list-mail-for-chat|read-mail-thread)\b/gi;
const INBOX_SPLIT_COMPARISON = /\binbox\b.*\bimportant\b.*\bother\b/is;

const DRAFT_LIST_TOOL = "list-gmail-drafts";
const LIST_MAIL_TOOL = "list-mail-for-chat";
const READ_THREAD_TOOL = "read-mail-thread";
const EXACT_SUBJECT = /\bexact subject\s+["“]([^"”]+)["”]/i;
const EXACT_SUBJECTS = /\bexact subjects?\s+["“]([^"”]+)["”]/gi;
const OPEN_MATCH_REQUEST =
  /(?:^|[.!?]\s+)open\s+(?:the\s+)?matching\s+(?:conversation|email|thread)\b/i;
const RECENT_SENDER_REQUEST =
  /^\s*(?:please\s+)?(?:find|search for|list|show)\s+(?:all\s+)?(?:e-?mails?|messages?|threads?|conversations?)\s+from\s+([\w.+-]+@[\w-]+(?:\.[\w-]+)+)[,]?\s+(?:and\s+)?(?:show|list|display|give me)\s+(?:only\s+)?(?:the\s+)?(?:latest|newest|most recent)\s+(\d+)(?:\s+(?:results?|e-?mails?|messages?|threads?|conversations?))?[.!?]?\s*$/i;
const MAIL_THREAD_URL = /^\/(?!\/)[\w/?=&.%+-]+$/;
const PRESERVE_UNREAD_REQUEST =
  /\b(?:do not|don’t|don't|without)\s+(?:modify(?:ing)?|chang(?:e|ing)|mark(?:ing))\b/i;
const ALL_MAIL_LIST_REQUEST =
  /\b(?:list|find|show|give|summari[sz]e|count|how many|what|which|tell me|read|archive|star|mark|label|trash|delete|move)\b/i;
const ALL_MAIL_QUANTIFIER = /\b(?:all|every|each|entire|whole)\b/i;
const BOUNDED_MAIL_LIST =
  /\b(?:first|last|latest|next|top|most recent)\s+\d+\s+(?:\w+\s+){0,3}(?:e-?mails?|threads?|messages?|conversations?)\b/i;
const PER_RESULT_DETAIL =
  /\bfor\s+(?:each|every)\s+(?:one|e-?mail|thread|message|conversation)\b/gi;
const MAIL_NOUN = /\b(?:e-?mails?|mail|inbox|threads?|messages?)\b/i;
const BATCH_SUBJECT_REQUEST = /\bsubjects?\b/i;
const BATCH_QUANTIFIER = /\b(?:each|every|all|both)\b/i;
const BATCH_MAIL_NOUN = /\b(?:e-?mails?|threads?|messages?|conversations?)\b/i;
const MAIL_READ_TOOLS = [
  "list-mail-for-chat",
  "read-mail-thread",
  "view-screen",
  "search-mail-contacts",
  "list-gmail-labels",
  "get-mail-connection-state",
  "get-mail-knowledge",
] as const;
const MAIL_WRITE_TOOLS = [
  "manage-gmail-thread",
  "manage-gmail-draft",
  "send-gmail-draft",
  "create-gmail-label",
  "delete-gmail-label",
  "manage-auto-archive-rule",
  "update-sample-triage",
] as const;
const SENT_MAIL_FOLLOW_UP_REQUEST =
  /\b(?:follow[- ]?ups?|nudge|needs? (?:a )?(?:reply|response)|waiting (?:on|for) a reply|sent mail|sent emails?)\b/i;
const SENT_MAIL_FOLLOW_UP_DRAFT_REQUEST =
  /\b(?:draft|nudge|chase|prepare|write|remind|follow\s+up)\b/i;
const NO_FOLLOW_UP_CANDIDATES =
  /\b(?:nothing matched|(?:no|zero|0) (?:matching|unanswered) (?:sent )?(?:threads?|conversations?|e-?mails?|messages?))\b/i;
const NO_FOLLOW_UP_NEEDED =
  /\b(?:(?:no|zero|0) (?:drafts?|follow[- ]?ups?|nudges?) (?:(?:are|were) )?(?:needed|required)|(?:no (?:sent )?(?:threads?|conversations?|e-?mails?|messages?)|nothing|none) (?:needs?|requires?) (?:a )?(?:follow[- ]?up|nudge))\b/i;
const EVERY_THREAD_HAD_A_REPLY =
  /\b(?:all|every|each)(?: (?:of )?the)? (?:sent )?(?:threads?|conversations?|e-?mails?|messages?) (?:already )?(?:had|has|have|received|got) (?:an? |at least one )?repl(?:y|ies)\b/i;

function sentMailFollowUpRequested(requestText: string | undefined) {
  return Boolean(requestText && SENT_MAIL_FOLLOW_UP_REQUEST.test(requestText));
}

function sentMailFollowUpDraftRequested(requestText: string | undefined) {
  return Boolean(
    requestText &&
    SENT_MAIL_FOLLOW_UP_REQUEST.test(requestText) &&
    SENT_MAIL_FOLLOW_UP_DRAFT_REQUEST.test(requestText),
  );
}
const DRAFT_VERIFICATION_RESULT =
  /\b(?:looks ready|missing (?:a )?(?:recipient|subject)|empty body|other problems?|could not verify|unable to verify|unverified)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function allMailListRequested(requestText: string | undefined) {
  if (!requestText) return false;
  const scope = BOUNDED_MAIL_LIST.test(requestText)
    ? requestText.replace(PER_RESULT_DETAIL, "")
    : requestText;
  return Boolean(
    ALL_MAIL_LIST_REQUEST.test(requestText) &&
    ALL_MAIL_QUANTIFIER.test(scope) &&
    MAIL_NOUN.test(requestText),
  );
}

type MailListProgress =
  | "complete"
  | "pages-remain"
  | "cap-reached"
  | "clipped"
  | "incomplete";

function leadingObject(prefix: string, key: string): unknown {
  const match = new RegExp(`"${key}":(\\{[^{}]*\\})`).exec(prefix);
  if (!match?.[1]) return undefined;
  try {
    return JSON.parse(match[1]);
  } catch {
    // coercion-ok: undefined means unreadable, and the caller then reports pages remaining
    return undefined;
  }
}

function mailListResultProgress(
  content: string,
  sentOnly: boolean,
): MailListProgress {
  let value: unknown;
  if (content.includes("...[truncated")) {
    const threadsAt = content.indexOf('"threads":');
    if (threadsAt < 0) return "pages-remain";
    const prefix = content.slice(0, threadsAt);
    const collected = leadingObject(prefix, "collected");
    const page = leadingObject(prefix, "page");
    if (!collected && !page) return "pages-remain";
    value = { collected, page };
  } else {
    try {
      value = JSON.parse(content);
    } catch {
      return "pages-remain";
    }
  }
  if (sentOnly && (!isRecord(value) || value.status !== "ok"))
    return "incomplete";
  if (!isRecord(value)) return "complete";
  const collected = value.collected;
  if (isRecord(collected) && collected.capReached === true)
    return "cap-reached";
  if (isRecord(collected) && collected.exhausted === false)
    return "pages-remain";
  const page = value.page;
  if (isRecord(page) && page.hasMore === true) return "pages-remain";
  if (isRecord(page) && page.complete === false) return "incomplete";
  return "complete";
}

function listedMailProgress(
  context: AgentLoopFinalResponseGuardContext,
  requireVisibleRows: boolean,
  sentOnly = false,
): MailListProgress[] {
  const calls = new Map(
    context.toolCalls
      .filter((call) => call.name === LIST_MAIL_TOOL && call.toolCallId)
      .map((call) => [call.toolCallId, call.input]),
  );
  const progressBySearch = new Map<string, MailListProgress>();
  for (const [index, result] of context.toolResults.entries()) {
    if (result.name !== LIST_MAIL_TOOL || (result.isError && !sentOnly))
      continue;
    const input = calls.get(result.toolCallId);
    if (sentOnly && isRecord(input) && input.folder !== "sent") continue;
    const search = isRecord(input)
      ? JSON.stringify([
          input.accountEmail ?? null,
          input.folder ?? "inbox",
          input.split ?? null,
          input.query ?? null,
        ])
      : sentOnly
        ? "sent"
        : String(index);
    if (result.isError) {
      progressBySearch.set(search, "incomplete");
      continue;
    }
    progressBySearch.set(
      search,
      requireVisibleRows && result.content.includes("...[truncated")
        ? "clipped"
        : mailListResultProgress(result.content, sentOnly),
    );
  }
  return [...progressBySearch.values()];
}

function completedCursorReport(context: AgentLoopFinalResponseGuardContext) {
  const calls = context.toolCalls.filter(
    (call) => call.name === LIST_MAIL_TOOL,
  );
  if (calls.length < 2) return;
  const results = new Map(
    context.toolResults.map((result) => [result.toolCallId, result]),
  );
  const rows = new Map<string, { url: string; subject: string }>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  let search: string | undefined;
  for (const [index, call] of calls.entries()) {
    const { input } = call;
    if (!isRecord(input) || input.collectAll || input.cursor !== cursor) return;
    const key = JSON.stringify([
      input.accountEmail,
      input.folder,
      input.split,
      input.query,
    ]);
    if (search !== undefined && search !== key) return;
    search = key;
    const result = results.get(call.toolCallId);
    if (!result || result.isError || result.content.includes("...[truncated"))
      return;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      return;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      !isRecord(value.page) ||
      (value.page.complete === false && value.page.hasMore !== true) ||
      (typeof value.page.unhydratedCount === "number" &&
        value.page.unhydratedCount > 0) ||
      !Array.isArray(value.threads)
    )
      return;
    for (const row of value.threads) {
      if (
        !isRecord(row) ||
        typeof row.threadId !== "string" ||
        typeof row.url !== "string" ||
        !MAIL_THREAD_URL.test(row.url)
      )
        return;
      rows.set(row.threadId, {
        url: row.url,
        subject:
          typeof row.subject === "string" ? row.subject : "Open conversation",
      });
    }
    const next = value.page.nextCursor;
    if (index === calls.length - 1) {
      if (next || value.page.hasMore !== false) return;
    } else {
      if (
        value.page.hasMore !== true ||
        typeof next !== "string" ||
        !next ||
        cursors.has(next)
      )
        return;
      cursors.add(next);
      cursor = next;
    }
  }
  return rows;
}

function recentSenderReport(
  context: AgentLoopFinalResponseGuardContext,
  sender: string,
  limit: number,
) {
  const query = `from:${sender}`;
  const searches = new Set(
    context.toolCalls
      .filter(
        ({ name, input }) =>
          name === LIST_MAIL_TOOL &&
          isRecord(input) &&
          input.folder === "all" &&
          input.query === query &&
          !input.cursor,
      )
      .map(({ toolCallId }) => toolCallId),
  );
  for (const result of context.toolResults.slice().reverse()) {
    if (
      result.name !== LIST_MAIL_TOOL ||
      result.isError ||
      !searches.has(result.toolCallId) ||
      result.content.includes("...[truncated")
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      value.stale ||
      !isRecord(value.page) ||
      (value.page.unhydratedCount ?? 0) !== 0 ||
      !Array.isArray(value.threads) ||
      (value.threads.length < limit && value.page.complete !== true)
    )
      continue;
    const rows = value.threads.slice(0, limit);
    const links: string[] = [];
    for (const row of rows) {
      if (
        !isRecord(row) ||
        typeof row.url !== "string" ||
        !MAIL_THREAD_URL.test(row.url) ||
        typeof row.subject !== "string"
      )
        break;
      const subject = row.subject
        .replace(/[\r\n]+/g, " ")
        .replace(/[\\[\]<>*_`]/g, "\\$&");
      links.push(
        `${links.length + 1}. [${subject || "Open conversation"}](${row.url})`,
      );
    }
    if (links.length === rows.length)
      return links.join("\n") || "No matching conversations.";
  }
}

function listedMailSummary(
  context: AgentLoopFinalResponseGuardContext,
  limit = 8,
): string | undefined {
  for (const result of context.toolResults.slice().reverse()) {
    if (
      result.name !== LIST_MAIL_TOOL ||
      result.isError ||
      result.content.includes("...[truncated")
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      !Array.isArray(value.threads)
    )
      continue;
    const rows = value.threads.filter(
      (row): row is Record<string, unknown> =>
        isRecord(row) &&
        typeof row.subject === "string" &&
        typeof row.url === "string" &&
        MAIL_THREAD_URL.test(row.url),
    );
    if (rows.length === 0) continue;
    const visible = rows.slice(0, limit);
    const links = visible.map((row, index) => {
      const subject = String(row.subject)
        .replace(/[\r\n]+/g, " ")
        .replace(/[\\[\]<>*_`]/g, "\\$&");
      return `${index + 1}. [${subject || "Open conversation"}](${String(row.url)})`;
    });
    const remaining = rows.length - visible.length;
    return `Here are the conversations that matched:\n${links.join("\n")}${
      remaining > 0 ? `\n\n(+${remaining} more not shown)` : ""
    }`;
  }
}

function batchSubjectsRequested(requestText: string | undefined) {
  return Boolean(
    requestText &&
    BATCH_SUBJECT_REQUEST.test(requestText) &&
    BATCH_QUANTIFIER.test(requestText) &&
    BATCH_MAIL_NOUN.test(requestText),
  );
}

type ListedSubject = { threadId: string; subject: string; url?: string };

function listedSubjects(
  context: AgentLoopFinalResponseGuardContext,
): ListedSubject[] {
  const byThread = new Map<string, ListedSubject>();
  for (const result of context.toolResults) {
    if (
      result.name !== LIST_MAIL_TOOL ||
      result.isError ||
      result.content.includes("...[truncated")
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      !Array.isArray(value.threads)
    )
      continue;
    for (const row of value.threads) {
      if (
        !isRecord(row) ||
        typeof row.threadId !== "string" ||
        typeof row.subject !== "string" ||
        !row.subject.trim()
      )
        continue;
      byThread.set(row.threadId, {
        threadId: row.threadId,
        subject: row.subject.trim(),
        ...(typeof row.url === "string" && MAIL_THREAD_URL.test(row.url)
          ? { url: row.url }
          : {}),
      });
    }
  }
  return [...byThread.values()];
}

function withoutReplyPrefix(subject: string) {
  return subject
    .replace(/^(?:(?:re|fwd?|fw)\s*:\s*)+/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function missingListedSubjects(
  context: AgentLoopFinalResponseGuardContext,
  text: string,
): ListedSubject[] {
  const rows = listedSubjects(context);
  if (rows.length < 2 || rows.length > 20) return [];
  const answer = text.toLowerCase().replace(/\s+/g, " ");
  return rows.filter(({ subject }) => {
    const needle = withoutReplyPrefix(subject);
    return needle.length > 0 && !answer.includes(needle);
  });
}

const CONFIRMED_THREAD_WRITE_STATUS = new Set(["ok", "completed"]);

const REQUESTED_THREAD_ACTIONS: Array<[string, RegExp]> = [
  ["read", /\bmark(?:ed|ing|s)?\b[^.!?\n]{0,80}\b(?:as\s+)?read\b/i],
  ["unread", /\bmark(?:ed|ing|s)?\b[^.!?\n]{0,80}\b(?:as\s+)?unread\b/i],
  ["archive", /\barchiv(?:e|es|ed|ing)\b/i],
  ["star", /\b(?:star|stars|starred)\b/i],
  ["trash", /\b(?:trash|trashes|trashed|delete[sd]?)\b/i],
  ["snooze", /\bsnooze[sd]?\b/i],
];

function requestedThreadActions(requestText: string | undefined) {
  const actions = new Set<string>();
  if (!requestText) return actions;
  const scope = requestText.replace(
    /\b(?:do not|don't|never|without)\b[^.!?\n]*/gi,
    " ",
  );
  for (const [action, pattern] of REQUESTED_THREAD_ACTIONS) {
    if (pattern.test(scope)) actions.add(action);
  }
  return actions;
}

function stringIds(value: unknown) {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

function operationThreadActions(operation: Record<string, unknown>) {
  const actions = new Set<string>();
  switch (operation.type) {
    case "archive":
      actions.add("archive");
      break;
    case "set-unread":
      actions.add(operation.unread === false ? "read" : "unread");
      break;
    case "set-starred":
      actions.add(operation.starred === false ? "unstar" : "star");
      break;
    case "set-label":
      if (operation.labelId === "TRASH" && operation.change === "add") {
        actions.add("trash");
      }
      actions.add("label");
      break;
    case "move-label": {
      const added = stringIds(operation.addLabelIds);
      const removed = stringIds(operation.removeLabelIds);
      if (added.includes("TRASH")) actions.add("trash");
      if (added.includes("SPAM")) actions.add("spam");
      if (added.length + removed.length > 0) actions.add("label");
      break;
    }
    case "snooze":
      actions.add("snooze");
      break;
    case "unsnooze":
      actions.add("unsnooze");
      break;
  }
  return actions;
}

function triageThreadActions(input: Record<string, unknown>) {
  const actions = new Set<string>();
  if (input.isArchived === true) actions.add("archive");
  if (input.isUnread === false) actions.add("read");
  if (input.isUnread === true) actions.add("unread");
  if (input.isStarred === true) actions.add("star");
  if (input.isStarred === false) actions.add("unstar");
  if (input.isTrashed === true) actions.add("trash");
  if (input.isSnoozed === true) actions.add("snooze");
  if (Array.isArray(input.labelIds)) actions.add("label");
  return actions;
}

function confirmedThreadWrites(
  context: AgentLoopFinalResponseGuardContext,
): Map<string, Set<string>> {
  const results = new Map(
    context.toolResults
      .filter((result) => result.toolCallId)
      .map((result) => [result.toolCallId, result]),
  );
  const written = new Map<string, Set<string>>();
  const record = (threadId: string, actions: Set<string>) => {
    if (actions.size === 0) return;
    const existing = written.get(threadId) ?? new Set<string>();
    for (const action of actions) existing.add(action);
    written.set(threadId, existing);
  };
  for (const { name, input, toolCallId } of context.toolCalls) {
    if (!isRecord(input) || !toolCallId) continue;
    const result = results.get(toolCallId);
    if (!result || result.isError || result.name !== name) continue;
    const parsed = toolRecord(result.content);
    if (!parsed.ok) continue;
    if (name === "update-sample-triage") {
      if (
        typeof input.threadId !== "string" ||
        parsed.value.threadId !== input.threadId
      )
        continue;
      record(input.threadId, triageThreadActions(input));
      continue;
    }
    if (name !== "manage-gmail-thread" || !isRecord(input.operation)) continue;
    const status = parsed.value.status;
    if (
      typeof status !== "string" ||
      !CONFIRMED_THREAD_WRITE_STATUS.has(status)
    )
      continue;
    const actions = operationThreadActions(input.operation);
    if (actions.size === 0) continue;
    const requested = stringIds(input.operation.threadIds);
    if (requested.length === 0) continue;
    const applied = Array.isArray(parsed.value.threadIds)
      ? new Set(stringIds(parsed.value.threadIds))
      : undefined;
    for (const threadId of requested) {
      if (!applied || applied.has(threadId)) record(threadId, actions);
    }
  }
  return written;
}

function batchSubjectsRepair(
  context: AgentLoopFinalResponseGuardContext,
  text: string,
  missing: ListedSubject[],
): string | undefined {
  const written = confirmedThreadWrites(context);
  const requested = requestedThreadActions(context.requestText);
  const confirmed = missing.every(({ threadId }) => {
    const actions = written.get(threadId);
    if (!actions) return false;
    for (const action of requested) {
      if (!actions.has(action)) return false;
    }
    return true;
  });
  if (!confirmed) return undefined;
  const lines = missing.map(({ subject, url }) => {
    const label = subject
      .replace(/[\r\n]+/g, " ")
      .replace(/[\\[\]<>*_`]/g, "\\$&");
    return url ? `- [${label}](${url})` : `- ${label}`;
  });
  if (lines.length === 0) return undefined;
  return `${text}\n\nMatched conversations:\n${lines.join("\n")}`;
}

const TRUNCATED_CONFIRMATION_TAIL = /[:;,—–-]$/;
const ARCHIVE_WRITE_TOOLS = new Set([
  "manage-gmail-thread",
  "match-and-act",
  "update-sample-triage",
]);

type ArchiveWrite = { threadIds: string[] };

function archiveWrite(
  context: AgentLoopFinalResponseGuardContext,
): ArchiveWrite | undefined {
  const threadIds = new Set<string>();
  let matched = false;
  for (const { name, input } of context.toolCalls) {
    if (!ARCHIVE_WRITE_TOOLS.has(name) || !isRecord(input)) continue;
    if (name === "update-sample-triage") {
      if (input.isArchived !== true) continue;
      matched = true;
      if (typeof input.threadId === "string") threadIds.add(input.threadId);
      continue;
    }
    const operation =
      name === "match-and-act"
        ? input.operation
        : isRecord(input.operation)
          ? input.operation.type
          : undefined;
    if (operation !== "archive") continue;
    matched = true;
    const ids =
      name === "manage-gmail-thread" && isRecord(input.operation)
        ? input.operation.threadIds
        : undefined;
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id === "string") threadIds.add(id);
    }
  }
  return matched ? { threadIds: [...threadIds] } : undefined;
}

function confirmationCutOff(text: string): boolean {
  const trimmed = text.trimEnd();
  if (!trimmed || /[.!?…)\]}”"’]$/.test(trimmed)) return false;
  const opens = (trimmed.match(/“/g) ?? []).length;
  const closes = (trimmed.match(/”/g) ?? []).length;
  return (
    opens !== closes ||
    TRUNCATED_CONFIRMATION_TAIL.test(trimmed) ||
    /[\p{L}\p{N}]$/u.test(trimmed)
  );
}

function archivedConversationLinks(
  context: AgentLoopFinalResponseGuardContext,
  threadIds: readonly string[],
): string[] {
  const wanted = new Set(threadIds);
  const rows = new Map<string, { subject: string; url: string }>();
  for (const result of context.toolResults) {
    if (
      result.name !== LIST_MAIL_TOOL ||
      result.isError ||
      result.content.includes("...[truncated")
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      !Array.isArray(value.threads)
    )
      continue;
    for (const row of value.threads) {
      if (
        !isRecord(row) ||
        typeof row.threadId !== "string" ||
        typeof row.subject !== "string" ||
        typeof row.url !== "string" ||
        !MAIL_THREAD_URL.test(row.url) ||
        (wanted.size > 0 && !wanted.has(row.threadId))
      )
        continue;
      rows.set(row.threadId, {
        subject: row.subject
          .replace(/[\r\n]+/g, " ")
          .replace(/[\\[\]<>*_`]/g, "\\$&"),
        url: row.url,
      });
    }
  }
  return [...rows.values()].map(
    ({ subject, url }) => `- [${subject || "Open conversation"}](${url})`,
  );
}

function archiveConfirmationFallback(
  context: AgentLoopFinalResponseGuardContext,
  threadIds: readonly string[],
): string {
  const links = archivedConversationLinks(context, threadIds);
  const count = threadIds.length || links.length;
  const conversations =
    count > 0
      ? `${count} conversation${count === 1 ? "" : "s"}`
      : "the requested conversations";
  return links.length > 0
    ? `Archived ${conversations}:\n${links.join("\n")}`
    : `Archived ${conversations}.`;
}

function archivedConversationSubjects(
  context: AgentLoopFinalResponseGuardContext,
  threadIds: readonly string[],
): string[] | null {
  const wanted = new Set(threadIds);
  if (wanted.size === 0) return null;
  const rows = new Map<string, string>();
  for (const result of context.toolResults) {
    if (
      result.name !== LIST_MAIL_TOOL ||
      result.isError ||
      result.content.includes("...[truncated")
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      !isRecord(value) ||
      value.status !== "ok" ||
      !Array.isArray(value.threads)
    )
      continue;
    for (const row of value.threads) {
      if (
        !isRecord(row) ||
        typeof row.threadId !== "string" ||
        typeof row.subject !== "string" ||
        !wanted.has(row.threadId)
      )
        continue;
      const subject = row.subject.replace(/[\r\n]+/g, " ").trim();
      if (subject) rows.set(row.threadId, subject);
    }
  }
  if (rows.size !== wanted.size) return null;
  return [...wanted].flatMap((id) => {
    const subject = rows.get(id);
    return subject ? [subject] : [];
  });
}

function comparableConfirmation(value: string) {
  return value.replaceAll("\\", "").replace(/\s+/g, " ").trim().toLowerCase();
}

const PARTIAL_MAIL_ACKNOWLEDGEMENT =
  /\b(?:partial|incomplete|truncat\w*|cap(?:ped|Reached|s)?|hit (?:the )?(?:cap|limit)|reached (?:the )?(?:cap|limit)|limit(?:ed)? to|not (?:all|complete|the full|the whole)|more (?:threads|emails|messages|results)|offer to continue|continue with (?:the )?next)\b/i;

function mailPartialAcknowledged(text: string) {
  return PARTIAL_MAIL_ACKNOWLEDGEMENT.test(text);
}

function draftVerificationRequested(requestText: string | undefined) {
  return Boolean(
    requestText &&
    /\bdrafts?\b/i.test(requestText) &&
    /\b(?:check|checking|verify|verification|review|reviewing|inspect|audit|validate|assess|go through|look over|make sure|ready|okay|ok)\b/i.test(
      requestText,
    ),
  );
}

function listedDraftIds(context: AgentLoopFinalResponseGuardContext): {
  ids: string[] | null;
  errored: boolean;
  pagesRemain: boolean;
} {
  const results = context.toolResults.filter(
    (result) => result.name === DRAFT_LIST_TOOL,
  );
  if (results.length === 0)
    return { ids: null, errored: false, pagesRemain: false };
  if (results.some((result) => result.isError))
    return { ids: null, errored: true, pagesRemain: false };

  const draftIds = new Set<string>();
  let pagesRemain = false;
  for (const result of results) {
    if (result.content.includes("...[truncated"))
      return { ids: null, errored: false, pagesRemain: false };
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      return { ids: null, errored: false, pagesRemain: false };
    }
    if (!isRecord(value) || !Array.isArray(value.drafts))
      return { ids: null, errored: false, pagesRemain: false };
    pagesRemain =
      typeof value.nextPageToken === "string" && value.nextPageToken !== "";
    for (const draft of value.drafts) {
      if (!isRecord(draft) || typeof draft.draftId !== "string")
        return { ids: null, errored: false, pagesRemain: false };
      draftIds.add(draft.draftId);
    }
  }
  return { ids: [...draftIds], errored: false, pagesRemain };
}

function hasDraftVerificationResults(text: string, ids: string[] | null) {
  if (ids?.length === 0) return /\b(?:no|zero|0) drafts?\b/i.test(text);
  const lines = text.split(/\r?\n/);
  if (ids === null) {
    return (
      (text.match(
        /\b(?:looks ready|missing (?:a )?(?:recipient|subject)|empty body|other problems?|could not verify|unable to verify|unverified)\b/gi,
      )?.length ?? 0) > 0
    );
  }
  return ids.every((id) =>
    lines.some((line) => {
      const idsOnLine = ids.filter((candidate) => line.includes(candidate));
      return (
        idsOnLine.length === 1 &&
        idsOnLine[0] === id &&
        DRAFT_VERIFICATION_RESULT.test(line)
      );
    }),
  );
}

function draftWriteIds(context: AgentLoopFinalResponseGuardContext) {
  const ids = new Set<string>();
  for (const { name, input } of context.toolCalls) {
    if (name !== "manage-gmail-draft" && name !== "send-gmail-draft") continue;
    if (!isRecord(input)) continue;
    const id =
      input.draftId ?? (name === "manage-gmail-draft" ? input.id : undefined);
    if (typeof id === "string" && id) ids.add(id);
  }
  for (const { name, content, isError } of context.toolResults) {
    if (
      isError ||
      (name !== "manage-gmail-draft" && name !== "send-gmail-draft")
    )
      continue;
    let result: unknown;
    try {
      result = JSON.parse(content);
    } catch {
      continue;
    }
    if (!isRecord(result)) continue;
    const id = isRecord(result.draft) ? result.draft.id : result.draftId;
    if (typeof id === "string" && id) ids.add(id);
  }
  return ids;
}

function createdFollowUpDrafts(
  context: AgentLoopFinalResponseGuardContext,
): { id: string; verified: boolean }[] {
  const drafts: { id: string; verified: boolean }[] = [];
  for (const { name, content, isError } of context.toolResults) {
    if (isError || name !== "manage-gmail-draft") continue;
    let result: unknown;
    try {
      result = JSON.parse(content);
    } catch {
      continue;
    }
    if (!isRecord(result) || !isRecord(result.draft)) continue;
    const id = result.draft.id;
    if (typeof id !== "string" || !id) continue;
    const readback = isRecord(result.readback) ? result.readback : undefined;
    drafts.push({
      id,
      verified: readback?.state === "confirmed" && readback.draftId === id,
    });
  }
  return drafts;
}

function requestsListedDraftIds(requestText: string) {
  const request = splitAgentKitMessageContext(requestText)
    .message.toLowerCase()
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");
  const ids = /^(?:the |their )?draft (?:ids?|identifiers?)$/;
  const direct = /^(?:include|show|return|give me) (.+)$/.exec(request);
  if (direct?.[1] && ids.test(direct[1])) return true;

  const command = /^(?:list|show|display|give(?: me)?|print) (.+)$/.exec(
    request,
  );
  if (!command?.[1]) return false;
  const drafts = /^(?:all )?(?:my|the) drafts$/;
  const [first, join, second, extra] = command[1].split(/ (and|for) /);
  if (!first || !second || extra) return false;
  return join === "for"
    ? ids.test(first) && drafts.test(second)
    : drafts.test(first) && ids.test(second.replace(/^include /, ""));
}

function hideDraftIds(text: string, ids: string[]) {
  return ids.reduce((answer, id, index) => {
    const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const identifier = new RegExp(
      "(?<![\\w-])(?:draft\\s*id\\s*[:=]?\\s*|id\\s*[:=]\\s*)?`?" +
        escapedId +
        "`?(?![\\w-])",
      "gi",
    );
    return answer.replace(identifier, `Draft ${index + 1}`);
  }, text);
}

function toolRecord(content: string) {
  try {
    const value: unknown = JSON.parse(content);
    return isRecord(value)
      ? { ok: true as const, value }
      : { ok: false as const };
  } catch {
    return { ok: false as const };
  }
}

function listedSubjectTarget(
  context: AgentLoopFinalResponseGuardContext,
  subject: string,
) {
  if (listedMailProgress(context, true).some((state) => state !== "complete"))
    return "incomplete" as const;
  let match;
  for (const result of context.toolResults) {
    if (result.name !== LIST_MAIL_TOOL) continue;
    const parsed = toolRecord(result.content);
    if (result.isError || !parsed.ok) return "incomplete" as const;
    const list = parsed.value;
    if (list.status !== "ok" || !Array.isArray(list.threads))
      return "incomplete" as const;
    for (const row of list.threads) {
      if (
        !isRecord(row) ||
        row.subject !== subject ||
        typeof row.threadId !== "string"
      )
        continue;
      const mailbox = list.accountEmail ?? row.accountEmail;
      const accountEmail = typeof mailbox === "string" ? mailbox : undefined;
      if (
        match &&
        (match.threadId !== row.threadId || match.accountEmail !== accountEmail)
      )
        return "ambiguous" as const;
      match = { threadId: row.threadId, accountEmail };
    }
  }
  return match;
}

function normalizeExactSubject(subject: string) {
  return subject
    .replace(/^(?:re:\s*)+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function missingRequestedSubjects(text: string, request: string) {
  const subjects = [...request.matchAll(EXACT_SUBJECTS)]
    .map((match) => match[1] ?? "")
    .filter((subject) => normalizeExactSubject(subject) !== "");
  if (subjects.length < 2) return [];
  const answer = text
    .replace(/\\([\\[\]<>*_`])/g, "$1")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return subjects.filter(
    (subject) => !answer.includes(normalizeExactSubject(subject)),
  );
}

function conversationGuard(
  context: AgentLoopFinalResponseGuardContext,
  request: string,
) {
  const exactSubject = EXACT_SUBJECT.exec(request)?.[1];
  const exactOpen = exactSubject && OPEN_MATCH_REQUEST.test(request);
  const silent = !context.text.trim();
  if (!exactOpen && !(silent && /\bopen\b/i.test(request))) return null;
  const read = context.toolCalls
    .filter((call) => call.name === READ_THREAD_TOOL)
    .at(-1);
  let target;
  if (read) {
    const result = context.toolResults.find(
      (item) =>
        read.toolCallId &&
        item.name === READ_THREAD_TOOL &&
        item.toolCallId === read.toolCallId,
    );
    const parsed =
      result && !result.isError ? toolRecord(result.content) : undefined;
    const data = parsed?.ok ? parsed.value : undefined;
    const input = read.input;
    if (
      !data ||
      !isRecord(input) ||
      typeof input.threadId !== "string" ||
      data.threadId !== input.threadId ||
      (input.accountEmail &&
        data.accountEmail &&
        input.accountEmail !== data.accountEmail)
    ) {
      return silent
        ? {
            retryMessage:
              "Explain that the requested conversation could not be verified. Do not open or report another search result as a match.",
            fallbackMessage: "I could not verify the requested conversation.",
            maxRetries: 1,
          }
        : null;
    }
    if (!exactOpen) return null;
    const matches = (value: unknown) =>
      isRecord(value) &&
      typeof value.subject === "string" &&
      (value.subject === exactSubject ||
        value.subject.replace(/^(?:re:\s*)+/i, "") === exactSubject);
    if (
      !matches(data) &&
      !(Array.isArray(data.messages) && data.messages.some(matches))
    ) {
      return silent
        ? {
            retryMessage:
              "Explain the subject mismatch without opening another conversation.",
            fallbackMessage:
              "I could not verify the requested subject in that conversation.",
            maxRetries: 1,
          }
        : null;
    }
    target = {
      threadId: input.threadId,
      accountEmail:
        typeof data.accountEmail === "string"
          ? data.accountEmail
          : input.accountEmail,
    };
  } else if (exactOpen && silent) {
    target = listedSubjectTarget(context, exactSubject);
    if (target === "incomplete")
      return {
        retryMessage:
          "Explain that the search was incomplete without opening a different conversation.",
        fallbackMessage:
          "The search results were incomplete. I could not verify the requested conversation.",
        maxRetries: 0,
      };
    if (target === "ambiguous")
      return {
        retryMessage:
          "Ask which conversation the user meant before opening anything.",
        fallbackMessage:
          "More than one conversation has that subject. Which conversation did you mean?",
        maxRetries: 0,
      };
  }
  if (!target) return null;
  const folder =
    /\b(?:in|from) (?:my |the )?(sent|inbox|starred|spam|trash|drafts|done|scheduled)\b/i
      .exec(request.replace(EXACT_SUBJECT, ""))?.[1]
      ?.toLowerCase();
  const attempts = context.toolCalls.filter((call) => call.name === "navigate");
  const last = attempts.at(-1);
  const nav = context.toolResults.find(
    (r) => r.name === "navigate" && r.toolCallId === last?.toolCallId,
  );
  const parsedNav = nav && !nav.isError ? toolRecord(nav.content) : undefined;
  const receipt = parsedNav?.ok ? parsedNav.value : undefined;
  const account =
    receipt?.accountEmail ??
    (isRecord(last?.input) ? last.input.accountEmail : undefined);
  if (
    isRecord(last?.input) &&
    last.input.threadId === target.threadId &&
    receipt?.threadRequested === true &&
    receipt.threadId === target.threadId &&
    (!folder || (receipt.folder ?? last.input.folder) === folder) &&
    (!target.accountEmail || !account || account === target.accountEmail)
  )
    return null;
  const navigation = {
    ...target,
    openThread: true,
    folder: folder ?? "all",
    ...(PRESERVE_UNREAD_REQUEST.test(request) ? { preserveUnread: true } : {}),
  };
  return {
    retryMessage:
      "If the read verifies the requested match, call navigate with " +
      JSON.stringify(navigation) +
      ". Then write one verification of the sender, complete subject, received date and body. Otherwise explain what you could not verify without opening another conversation. Never end the turn on the tool result.",
    fallbackMessage:
      "I could not confirm that the requested conversation opened.",
    maxRetries: attempts.length >= 2 ? 0 : 1,
  };
}

function unconfirmedMarkRead(context: AgentLoopFinalResponseGuardContext) {
  const confirmed = new Map<string, boolean>();
  for (const { name, input, toolCallId } of context.toolCalls) {
    if (name !== "manage-gmail-thread" || !isRecord(input)) continue;
    const { operation, accountEmail } = input;
    if (
      !isRecord(operation) ||
      operation.type !== "set-unread" ||
      operation.unread !== false ||
      !Array.isArray(operation.threadIds)
    )
      continue;
    const result = context.toolResults.find(
      (item) => item.name === name && item.toolCallId === toolCallId,
    );
    const parsed =
      result && !result.isError ? toolRecord(result.content) : undefined;
    const status = parsed?.ok ? parsed.value.status : undefined;
    const account =
      typeof accountEmail === "string" ? accountEmail.trim().toLowerCase() : "";
    for (const id of operation.threadIds) {
      const key = JSON.stringify([account, id]);
      confirmed.set(key, status === "completed" || status === "ok");
    }
  }
  const count = [...confirmed.values()].filter(Boolean).length;
  if (count === confirmed.size) return;
  return count
    ? `I confirmed the mark-read change for ${count} of the requested conversations. I could not confirm the rest.`
    : "I could not confirm that the requested conversations were marked as read.";
}

export const mailFinalResponseGuard: AgentLoopFinalResponseGuard = (
  context: AgentLoopFinalResponseGuardContext,
) => {
  const text = context.text.trim();
  const replyLeaksInternals = text.search(INTERNAL_MAIL_TERMS) !== -1;
  const called = new Set(context.toolCalls.map((call) => call.name));
  for (const result of context.toolResults.slice().reverse()) {
    if (
      result.isError ||
      ![
        "manage-gmail-thread",
        "match-and-act",
        "manage-auto-archive-rule",
        "send-gmail-draft",
        "confirm-mail-chat-change",
      ].includes(result.name)
    )
      continue;
    let value: unknown;
    try {
      value = JSON.parse(result.content);
    } catch {
      continue;
    }
    if (
      (result.name === "manage-gmail-thread" ||
        result.name === "match-and-act") &&
      isRecord(value) &&
      archiveReviewSchema.safeParse(value.archiveReview).success
    ) {
      return text
        ? {
            retryMessage: "The archive review is shown in chat.",
            fallbackMessage: "",
            clearAllText: true,
            maxRetries: 0,
          }
        : null;
    }
    if (
      isRecord(value) &&
      typeof value.message === "string" &&
      (value.status === "awaiting_approval" ||
        value.approvalPending === true ||
        result.name === "confirm-mail-chat-change")
    ) {
      return text === value.message
        ? null
        : {
            retryMessage: "Reply with the short Mail confirmation sentence.",
            fallbackMessage: value.message,
            clearAllText: true,
            maxRetries: 0,
          };
    }
  }
  const markReadWarning = unconfirmedMarkRead(context);
  if (markReadWarning) {
    return {
      retryMessage:
        "Do not report an unconfirmed mark-read operation as complete.",
      fallbackMessage: markReadWarning,
      clearAllText: true,
      maxRetries: 0,
    };
  }
  const latestDraftSend = context.toolResults
    .filter((result) => result.name === "send-gmail-draft")
    .pop();
  if (latestDraftSend && !latestDraftSend.isError) {
    let receipt: unknown;
    try {
      receipt = JSON.parse(latestDraftSend.content);
    } catch {
      receipt = undefined;
    }
    if (
      isRecord(receipt) &&
      receipt.status === "queued" &&
      (!text ||
        /\bsent\b/i.test(
          text.replace(/\b(?:not|yet to be|hasn't been|wasn't) sent\b/gi, ""),
        ))
    ) {
      return {
        retryMessage:
          "The draft send is queued. Tell the user it is still in progress and completion is unconfirmed. Do not claim it was sent or retry sending.",
        fallbackMessage: "Your draft send is still in progress.",
        maxRetries: 1,
      };
    }
  }
  const draftList = called.has(DRAFT_LIST_TOOL)
    ? listedDraftIds(context)
    : null;
  if (draftList) {
    if (
      draftVerificationRequested(context.requestText) &&
      draftList.pagesRemain
    ) {
      return {
        retryMessage:
          "You answered a drafts check from only the first page of list-gmail-drafts, and the result had a nextPageToken. Call list-gmail-drafts again with that pageToken until no nextPageToken remains, then state a verification result for every draft. Never present one page as all of the drafts.",
        fallbackMessage:
          "I could only read the first page of your drafts, so the check is not complete. Ask me again and I will follow every page.",
        maxRetries: 1,
      };
    }
    if (
      !text ||
      (draftVerificationRequested(context.requestText) &&
        !draftList.errored &&
        !hasDraftVerificationResults(text, draftList.ids))
    ) {
      return {
        retryMessage:
          "You ended the turn on the list-gmail-drafts result without a complete written answer. Reply now with the number of drafts, then each draft's recipient, subject and draftId. When the user asked to check, verify or review drafts, state a verification result for every draft: looks ready, missing recipient, missing subject, empty body, or another problem. Say there are no drafts when the list was empty.",
        fallbackMessage:
          "I listed your drafts but could not finish the check. Ask me again and I will report each draft and its verification result.",
        maxRetries: 1,
      };
    }
  }
  const draftIds = new Set(draftList?.ids ?? []);
  if (draftIds.size && requestsListedDraftIds(context.requestText ?? ""))
    draftIds.clear();
  for (const id of draftWriteIds(context)) draftIds.add(id);
  const publicAnswer = hideDraftIds(text, [...draftIds]);
  if (publicAnswer !== text) {
    return {
      retryMessage: publicAnswer,
      fallbackMessage: publicAnswer,
      clearAllText: true,
      maxRetries: 0,
    };
  }
  if (draftList && !replyLeaksInternals) return null;
  const recentSender = RECENT_SENDER_REQUEST.exec(context.requestText ?? "");
  const sender = recentSender?.[1];
  const recentLimit = Number(recentSender?.[2]);
  if (
    sender &&
    recentLimit > 0 &&
    recentLimit <= MAIL_CHAT_MAX_LIMIT &&
    !MAIL_WRITE_TOOLS.some((tool) => called.has(tool))
  ) {
    const report = recentSenderReport(context, sender, recentLimit);
    if (report !== undefined) {
      return {
        retryMessage: report,
        fallbackMessage: report,
        clearAllText: true,
        maxRetries: 0,
      };
    }
    return {
      retryMessage: `Search the current mailbox with list-mail-for-chat, folder "all", query "from:${sender}", limit ${recentLimit}, and no cursor or collectAll. Use this turn's results for the answer.`,
      fallbackMessage: "I could not verify the latest matching conversations.",
      clearAllText: true,
      maxRetries: 1,
    };
  }
  if (allMailListRequested(context.requestText)) {
    const grouped = INBOX_SPLIT_COMPARISON.test(context.requestText ?? "");
    const progress = listedMailProgress(context, grouped);
    if (progress.includes("clipped")) {
      return {
        retryMessage:
          "A bulk result was clipped before all conversations were visible. Read the affected Inbox, Important, and Other searches in cursor order from the beginning using small pages. Keep each search fixed and follow its cursor until the last page. Compare conversation IDs and report category counts and the unique total. Describe any gaps in plain language.",
        fallbackMessage:
          "I could not verify a complete count across Inbox, Important, and Other.",
      };
    }
    if (
      progress.includes("pages-remain") ||
      (grouped && progress.includes("cap-reached"))
    ) {
      return {
        retryMessage: grouped
          ? "Some category searches still have pages remaining. Keep each original search fixed and follow its cursor with small pages until it ends. Then compare the category results and report the unique count and any coverage gaps in plain language."
          : "You answered an all-mail request from only the visible first page. Repeat each unfinished list-mail-for-chat search with its original query, folder and account using collectAll true (and a maxThreads high enough for the request). Report every returned thread with collected.uniqueThreads and collected.exhausted. When collected.capReached is true, say plainly that the list is partial and offer to continue with page.nextCursor. Never present one page as all of the mail.",
        fallbackMessage:
          "Some searches still had more pages. I could not verify a complete list.",
        maxRetries: 1,
      };
    }
    if (
      (progress.includes("cap-reached") || progress.includes("incomplete")) &&
      !mailPartialAcknowledged(context.text)
    ) {
      return {
        retryMessage: progress.includes("cap-reached")
          ? "The search reached its collection cap. Continue with the cursor if present. Report the verified count and label any partial result."
          : "The search coverage is incomplete. Reply with the verified count and say what could not be checked. Never present a partial result as complete.",
        fallbackMessage: "I could verify only part of the search.",
        maxRetries: 1,
      };
    }
  }
  if (
    allMailListRequested(context.requestText) &&
    /\bexact (?:count|total|number)\b/i.test(context.requestText ?? "") &&
    /\b(?:show|list|give me)\b/i.test(context.requestText ?? "")
  ) {
    const rows = completedCursorReport(context);
    if (rows) {
      const count = `${rows.size} conversations`;
      const links = [...rows.values()].map(
        ({ subject, url }) =>
          `- [${subject.replace(/[\r\n]+/g, " ").replace(/[\\[\]]/g, "\\$&")}](${url})`,
      );
      if (
        !context.text.includes(count) ||
        links.some(
          (link) =>
            !context.text.includes(link.slice(link.lastIndexOf("](") + 2, -1)),
        )
      ) {
        return {
          retryMessage: `The completed search returned exactly ${count}. Report that exact total and include each conversation link from every page.`,
          fallbackMessage: [`Found ${count}.`, "", ...links].join("\n"),
          maxRetries: 1,
        };
      }
    }
  }
  const resolvedRequest = splitAgentKitMessageContext(
    context.requestText ?? "",
  ).message;
  const missingSubjects = missingRequestedSubjects(text, resolvedRequest);
  if (missingSubjects.length > 0) {
    const named = missingSubjects
      .map((subject) => JSON.stringify(subject))
      .join(", ");
    return {
      retryMessage: `Your answer did not cover every requested subject. Name and verify each requested exact subject, or say plainly which ones you could not verify. Missing: ${named}. Never end the turn on a partial batch.`,
      fallbackMessage: `I could not cover every requested conversation. Missing: ${named}.`,
      maxRetries: 1,
    };
  }
  const conversation = conversationGuard(context, resolvedRequest);
  if (conversation) return conversation;
  if (replyLeaksInternals) {
    return {
      retryMessage:
        "Rewrite your final answer in plain language. Keep the category results, counts, duplicate check, and any coverage gaps. Omit all tool names, parameter names, and internal diagnostics.",
      fallbackMessage: text.replace(INTERNAL_MAIL_TERMS, "search details"),
      clearAllText: true,
    };
  }
  if (
    sentMailFollowUpDraftRequested(context.requestText) &&
    MAIL_READ_TOOLS.some((tool) => called.has(tool)) &&
    !MAIL_WRITE_TOOLS.some(
      (tool) => tool !== "manage-gmail-draft" && called.has(tool),
    )
  ) {
    const drafts = createdFollowUpDrafts(context);
    const unverified = drafts.filter((draft) => !draft.verified);
    if (unverified.length > 0) {
      return {
        retryMessage:
          "A follow-up draft was saved without a confirmed readback. Read each saved draft from the state, to and subject its manage-gmail-draft readback returned plus the body you wrote; report a draft as unverified when the readback is stale or unavailable. Never claim a saved draft without its confirmed readback.",
        fallbackMessage:
          "I saved follow-up drafts but could not verify them from the action readback. Ask me again and I will report each draft's verification state.",
        maxRetries: 1,
      };
    }
    const noFollowUpNeeded =
      NO_FOLLOW_UP_CANDIDATES.test(text) ||
      NO_FOLLOW_UP_NEEDED.test(text) ||
      EVERY_THREAD_HAD_A_REPLY.test(text);
    if (
      drafts.length === 0 &&
      noFollowUpNeeded &&
      listedMailProgress(context, false, true).some(
        (state) => state !== "complete",
      )
    ) {
      return {
        retryMessage:
          "The sent mail search failed or was incomplete. Report what you could not check without claiming there were no matches.",
        fallbackMessage:
          "I couldn’t check your sent mail, so I can’t tell which threads need a follow-up.",
        clearAllText: true,
        maxRetries: 0,
      };
    }
    if (drafts.length === 0 && !noFollowUpNeeded) {
      return {
        retryMessage:
          "You read sent mail for a follow-up and ended before creating a draft. Create a draft for every thread confirmed unanswered with manage-gmail-draft and never send it, verify each saved draft from the state, to and subject the action's readback returns plus the body you wrote, then reply with the threads read, the threads you could not read, and the drafts created and verified. When every thread already had a reply or nothing matched, say so plainly.",
        fallbackMessage:
          listedMailSummary(context) ??
          "I read your sent mail but could not finish the follow-ups. Ask me again and I will draft and verify each one.",
        maxRetries: 1,
      };
    }
  }
  const writes = context.toolCalls.filter((call) =>
    MAIL_WRITE_TOOLS.some((tool) => tool === call.name),
  );
  if (text && batchSubjectsRequested(context.requestText)) {
    const missing = missingListedSubjects(context, text);
    if (missing.length > 0) {
      const repaired =
        writes.length > 0
          ? batchSubjectsRepair(context, text, missing)
          : undefined;
      if (repaired) {
        return {
          retryMessage: repaired,
          fallbackMessage: repaired,
          clearAllText: true,
          maxRetries: 0,
        };
      }
      return {
        retryMessage:
          "Your reply omitted the subject of conversations the user asked to see listed. Name every returned conversation with its sender, complete subject and date before ending the turn. Do not call another tool; use the results you already have.",
        fallbackMessage:
          listedMailSummary(context) ??
          "I listed your conversations but could not include every subject. Ask me again and I will report each one with its subject.",
        clearAllText: true,
        maxRetries: 1,
      };
    }
  }
  const archive = archiveWrite(context);
  if (
    text &&
    archive &&
    confirmationCutOff(text) &&
    !context.toolResults.some(
      (result) =>
        result.isError && MAIL_WRITE_TOOLS.some((tool) => tool === result.name),
    )
  ) {
    return {
      retryMessage:
        "Your reply stopped mid-sentence after the archive completed. Reply now with one complete confirmation sentence that names each archived conversation and says it is in Done; do not call another tool, use the results you already have.",
      fallbackMessage: archiveConfirmationFallback(context, archive.threadIds),
      clearAllText: true,
      maxRetries: 1,
    };
  }
  if (text && archive && archive.threadIds.length > 0) {
    const subjects = archivedConversationSubjects(context, archive.threadIds);
    const answer = comparableConfirmation(text);
    if (
      subjects?.some(
        (subject) => !answer.includes(comparableConfirmation(subject)),
      )
    ) {
      return {
        retryMessage:
          "Your reply omitted some of the archived conversations. Reply now with one complete confirmation sentence that names each archived conversation and says it is in Done; do not call another tool, use the results you already have.",
        fallbackMessage: archiveConfirmationFallback(
          context,
          archive.threadIds,
        ),
        clearAllText: true,
        maxRetries: 1,
      };
    }
  }
  if (text) return null;
  const lastResult = context.toolResults.at(-1);
  if (
    writes.length === 1 &&
    lastResult?.name === "manage-gmail-draft" &&
    !context.toolResults.some((result) => result.isError)
  ) {
    let saved: unknown;
    try {
      saved = JSON.parse(lastResult.content);
    } catch {
      saved = undefined;
    }
    if (
      isRecord(saved) &&
      isRecord(saved.draft) &&
      typeof saved.draft.id === "string" &&
      isRecord(saved.readback) &&
      saved.readback.state === "confirmed" &&
      saved.readback.draftId === saved.draft.id
    ) {
      return {
        retryMessage: "Your draft was saved and verified.",
        maxRetries: 0,
      };
    }
  }
  if (writes.length > 0) {
    return {
      retryMessage:
        "You ended the turn after changing mail with no written answer. Reply now with a one-line confirmation of what changed: name the conversation and the action taken (archived, starred, marked read, labeled, trashed or snoozed), the draft you saved and its readback state, or the message you sent. Never end on the tool result.",
      fallbackMessage:
        "I changed your mail but could not finish the confirmation. Ask me again and I will report exactly what changed.",
      maxRetries: 1,
    };
  }
  const splitChange = context.toolResults
    .slice()
    .reverse()
    .find(
      ({ name }) =>
        name === "add-mail-split" ||
        name === "remove-mail-split" ||
        name === "update-mail-split-config",
    );
  if (splitChange?.name === "add-mail-split" && !splitChange.isError) {
    let saved: unknown;
    try {
      saved = JSON.parse(splitChange.content);
    } catch {
      saved = undefined;
    }
    if (
      isRecord(saved) &&
      typeof saved.accountEmail === "string" &&
      isRecord(saved.split) &&
      typeof saved.split.externalId === "string" &&
      saved.split.externalId
    ) {
      const query = new URLSearchParams({
        destination: "mail",
        split: saved.split.externalId,
        account: saved.accountEmail,
      });
      return {
        retryMessage:
          "The split was saved. Complete the remaining requested steps without saving the split again, then reply with what you verified and any step you could not complete.",
        fallbackMessage: `Your split was saved. [Open it in Mail](/home?${query}). I could not confirm the remaining steps.`,
        maxRetries: 1,
      };
    }
  }
  if (MAIL_READ_TOOLS.some((tool) => called.has(tool))) {
    const followUp = sentMailFollowUpRequested(context.requestText);
    return {
      retryMessage: followUp
        ? "You ended the turn on a mail read without a written answer. Reply now with the answer the user asked for: for a sent-mail follow-up, list the threads that still need a nudge with recipient, subject and date sent, and say which ones already had replies; when nothing matched, say so plainly. Never end on the tool result."
        : "You ended the turn on a mail read without a written answer. Reply now with the answer the user asked for, such as a conversation summary, a contact, a label or a connection detail; when nothing matched, say so plainly. Never end on the tool result.",
      fallbackMessage:
        listedMailSummary(context) ??
        "I read your mail but could not finish the answer. Ask me again and I will summarize what matched.",
      maxRetries: 1,
    };
  }
  return null;
};

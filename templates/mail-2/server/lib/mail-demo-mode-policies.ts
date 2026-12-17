import { fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import type {
  InboxSyncMetadata,
  InboxThreadItem,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import type { EvaluateAiSplitBatchResult } from "../../shared/mail-ai-split.js";
import type {
  AutoArchiveLogEntry,
  AutoArchiveRuleView,
} from "../../shared/mail-auto-archive.js";
import type { MailChatResult } from "../../shared/mail-chat-list.js";
import type { MailCustomViewResult } from "../../shared/mail-custom-view.js";
import type { MailSyncState } from "../../shared/mail-sync-state.js";
import type {
  InboxThreadDetailResult,
  MailThreadComment,
} from "../../shared/thread-detail.js";
import { runAsGmailOpen } from "./gmail-call-source.js";
import type { GmailDraftListPage } from "./gmail-draft-list.js";
import { getGmailThread } from "./gmail-inbox.js";
import { resolveAutoArchiveAccount } from "./mail-auto-archive-actions.js";
import {
  demoMessageItem,
  readMailDemoGate,
  type DemoMessageRow,
  type MailDemoGate,
} from "./mail-demo-mode.js";

type Args = Record<string, unknown>;

interface FilterContext {
  args: Args;
  ownerEmail: string;
  gate: MailDemoGate;
  rerun(args: Args): Promise<unknown>;
}

export type MailDemoPolicy =
  | "open"
  | "filtered-at-source"
  | "blocked"
  | ((result: never, context: FilterContext) => Promise<unknown>);

const MAX_PAGES_PER_READ = 8;
const ROWS_PER_PAGE = 30;

const text = (value: unknown) => (typeof value === "string" ? value : "");

function notFound(): never {
  fail("The conversation was not found.", {
    errorCode: "gmail_resource_not_found",
    statusCode: 404,
  });
}

async function keepItems(
  gate: MailDemoGate,
  accountEmail: string,
  items: readonly InboxThreadItem[],
): Promise<InboxThreadItem[]> {
  const visible = await gate.keepThreads(accountEmail, items);
  return visible.map((item) => {
    const {
      listIdsByMessage: _listIds,
      rfc822MessageIdsByMessage: _rfc822Ids,
      messageDatesByMessage: _dates,
      messageIdsByMessage: _messageIds,
      messageLabelIdsByMessage: _labelIds,
      messageSizeEstimatesBytes: _sizes,
      sizeBytes: _size,
      ...row
    } = item;
    return { ...row, messageCount: 1 };
  });
}

async function keepMessages(
  detail: InboxThreadDetailResult,
  { gate }: FilterContext,
) {
  const visible = await gate.keepMessages(detail);
  return visible.messages.length ? visible : notFound();
}

function accountOf(result: InboxThreadsResult, args: Args): string {
  return result.connection.status === "connected"
    ? result.connection.accountEmail
    : text(args.accountEmail);
}

function withoutSyncTotals(sync: InboxSyncMetadata): InboxSyncMetadata {
  const { backfill: _backfill, catchUp: _catchUp, ...state } = sync;
  return state;
}

async function listInboxThreads(
  first: InboxThreadsResult,
  context: FilterContext,
) {
  const { args, gate } = context;
  const account = accountOf(first, args);
  let result = first;
  const items = await keepItems(gate, account, result.items);
  for (
    let page = 1;
    page < MAX_PAGES_PER_READ &&
    items.length < ROWS_PER_PAGE &&
    result.page?.nextCursor &&
    !args.retrySearchMessages;
    page += 1
  ) {
    const { nextCursor } = result.page;
    result = (await context.rerun({
      ...args,
      cursor: nextCursor,
    })) as InboxThreadsResult;
    const listed = new Set(items.map(({ threadId }) => threadId));
    items.push(
      ...(await keepItems(gate, account, result.items)).filter(
        ({ threadId }) => !listed.has(threadId),
      ),
    );
    if (result.page?.nextCursor === nextCursor) break;
  }
  const { stale, sync, ...rest } = result;
  return {
    ...rest,
    ...(sync ? { sync: withoutSyncTotals(sync) } : {}),
    ...(stale && stale.code !== "gmail_sync_pending" ? { stale } : {}),
    items,
    splits: result.splits.map(({ capped: _capped, ...split }) => {
      const active = split.id === result.activeSplitId;
      return {
        ...split,
        total: active ? items.length : 0,
        unread: active ? items.filter((item) => item.isUnread).length : 0,
        complete:
          active && args.cursor === undefined && result.page?.hasMore === false,
      };
    }),
  } satisfies InboxThreadsResult;
}

type ChatResult = MailChatResult & {
  filterProposal?: unknown;
  suggestions?: unknown;
  existingSplit?: unknown;
};

async function listMailForChat(first: ChatResult, context: FilterContext) {
  const { args, gate } = context;
  const visibleThreads = async (page: ChatResult) => {
    const threads = page.threads ?? [];
    const kept = new Set(
      (
        await gate.keepThreads(
          page.accountEmail ?? text(args.accountEmail),
          threads.map(({ threadId, from, subject, snippet }) => ({
            threadId,
            from: from.name,
            fromEmail: from.email,
            subject,
            snippet,
          })),
        )
      ).map(({ threadId }) => threadId),
    );
    return threads
      .filter(({ threadId }) => kept.has(threadId))
      .map((thread) => ({ ...thread, messageCount: 1 }));
  };
  let result = first;
  let threads = await visibleThreads(result);
  for (
    let page = 1;
    page < MAX_PAGES_PER_READ && !threads.length && result.page?.nextCursor;
    page += 1
  ) {
    result = (await context.rerun({
      ...args,
      cursor: result.page.nextCursor,
    })) as ChatResult;
    threads = await visibleThreads(result);
  }
  const {
    filterProposal: _filterProposal,
    suggestions: _suggestions,
    existingSplit: _existingSplit,
    ...rest
  } = result;
  return {
    ...rest,
    ...(result.threads ? { threads } : {}),
    ...(result.collected
      ? {
          collected: {
            ...result.collected,
            uniqueThreads: threads.length,
            unreadThreads: threads.filter(({ unread }) => unread).length,
            duplicatesDropped: 0,
          },
        }
      : {}),
  };
}

interface ChatThreadResult {
  subject: string;
  messageCount: number;
  omittedEarlier: number;
  replyHint: unknown;
  messages: Array<DemoMessageRow & { subject: string }>;
}

async function readMailThread(
  result: ChatThreadResult,
  { gate }: FilterContext,
) {
  const messages = await gate.keep(result.messages, demoMessageItem);
  if (!messages.length) notFound();
  const complete = messages.length === result.messages.length;
  const { replyHint, ...rest } = result;
  return {
    ...rest,
    subject: messages.find(({ subject }) => subject)?.subject ?? "",
    messageCount: messages.length,
    omittedEarlier: 0,
    messages,
    ...(complete ? { replyHint } : {}),
  };
}

async function viewScreen(
  screen: Record<string, unknown>,
  { gate }: FilterContext,
) {
  const next = { ...screen };
  const open = screen.openThread as
    | {
        available?: boolean;
        threadId: string;
        accountEmail: string;
        subject: string;
        snippet: string;
        note?: string;
        from: { name: string; email: string };
      }
    | undefined;
  if (open?.available) {
    const [kept] = await gate.keepThreads(open.accountEmail, [
      {
        threadId: open.threadId,
        from: open.from.name,
        fromEmail: open.from.email,
        subject: open.subject,
        snippet: open.snippet,
      },
    ]);
    if (!kept) {
      next.openThread = {
        available: false,
        reason: "not-cached",
        threadId: open.threadId,
        note: open.note,
      };
      next.openContact = null;
    }
  }
  const composer = screen.composer as Record<string, unknown> | undefined;
  if (composer?.open === true) {
    const [kept] = await gate.keep([composer], () =>
      demoMessageItem({
        id: "composer",
        fromEmail: text(composer.from),
        to: text(composer.to),
        cc: text(composer.cc),
        bcc: text(composer.bcc),
        subject: text(composer.subject),
        bodyText: text(composer.text) || "(empty draft)",
      }),
    );
    if (!kept)
      next.composer = {
        open: true,
        mode: composer.mode,
        threadId: composer.threadId,
        draftId: composer.draftId,
      };
  }
  const selected = screen.selectedThread as
    | { status?: string; threadId: string; from: string; subject: string }
    | undefined;
  if (selected?.status === "visible") {
    const [kept] = await gate.keep(
      [selected],
      ({ threadId, from, subject }) => ({
        id: threadId,
        senders: [],
        content: `${from}\n${subject}`,
      }),
    );
    if (!kept)
      next.selectedThread = {
        status: "not_returned_in_current_split",
        threadId: selected.threadId,
      };
  }
  return next;
}

const withoutRunTotals = (rule: AutoArchiveRuleView): AutoArchiveRuleView => ({
  ...rule,
  previewCounts: null,
  lastRun: null,
  exclusions: [],
});

const changedRule = async (result: { rule?: AutoArchiveRuleView | null }) =>
  result.rule ? { ...result, rule: withoutRunTotals(result.rule) } : result;

const FILTERS = {
  "get-mail-sync-state": async (state: MailSyncState) => ({
    ...state,
    backfill: null,
    catchUp: null,
  }),
  "list-auto-archive-rules": async (result: {
    rules: AutoArchiveRuleView[];
  }) => ({ ...result, rules: result.rules.map(withoutRunTotals) }),
  "manage-auto-archive-rule": changedRule,
  "run-auto-archive-rule": changedRule,
  "set-auto-archive-rule-enabled": changedRule,
  "list-bulk-actions": async () => ({ actions: [] }),
  "list-inbox-threads": listInboxThreads,
  "list-inbox-previews": async (
    result: { previews: Array<{ threadId: string; snippet: string }> },
    { args, gate },
  ) => ({
    ...result,
    previews: await gate.keepThreads(text(args.accountEmail), result.previews),
  }),
  "get-mail-split-counts": async () => ({
    status: "unavailable" as const,
    splits: [],
  }),
  "list-mail-for-chat": listMailForChat,
  "read-mail-thread": readMailThread,
  "view-screen": viewScreen,
  "get-gmail-thread": keepMessages,
  "get-sample-thread": keepMessages,
  "get-selected-gmail-thread-metadata": openedThreadRow,
  "get-contact-recent-threads": async (
    result: { items: InboxThreadItem[] },
    { args, gate },
  ) => ({
    ...result,
    items: await keepItems(gate, text(args.accountEmail), result.items),
  }),
  "get-draft-contact-recent-threads": async (
    result: { items: InboxThreadItem[] },
    { args, gate },
  ) => ({
    items: await keepItems(gate, text(args.accountEmail), result.items),
  }),
  "get-contact-profile": async (result: object, { args, gate }) => {
    const email = text(args.contactEmail).toLowerCase();
    const [kept] = await gate.keep([result], () => ({
      id: `contact:${email}`,
      senders: email ? [email] : [],
      content: JSON.stringify(result),
    }));
    return kept ?? notFound();
  },
  "search-mail-contacts": async (
    result: {
      contacts: Array<{ email: string; name?: string; labels?: string[] }>;
    },
    { gate },
  ) => ({
    ...result,
    contacts: await gate.keep(result.contacts, (contact) => ({
      id: `contact:${contact.email.toLowerCase()}`,
      senders: [contact.email],
      content: [contact.name, contact.email, ...(contact.labels ?? [])]
        .filter(Boolean)
        .join("\n"),
    })),
  }),
  "reply-to-person": async (
    result: {
      status: string;
      threadId?: string;
      accountEmail?: string;
      name?: string;
      to?: string;
      subject?: string;
    },
    { args, gate },
  ) => {
    if (result.status !== "ok" || !result.threadId) return result;
    const [kept] = await gate.keepThreads(result.accountEmail ?? "", [
      {
        threadId: result.threadId,
        from: result.name ?? "",
        fromEmail: result.to ?? "",
        subject: result.subject ?? "",
      },
    ]);
    return kept
      ? { ...result, alsoMatched: [] }
      : {
          status: "not_found" as const,
          message: `No conversation from "${text(args.person)}" was found. Ask the user for the address or which conversation they mean.`,
        };
  },
  "evaluate-ai-split": filterAiSplit,
  "list-split-tagged-threads": filterAiSplit,
  "get-custom-view": async (
    result: MailCustomViewResult,
    { gate },
  ): Promise<MailCustomViewResult> => {
    if (result.status !== "ok") return result;
    const { view } = result;
    const [named] = await gate.keep([view], () => ({
      id: view.id,
      senders: [],
      content: [
        view.title,
        ...view.sections.flatMap((section) => [
          section.label,
          section.description ?? "",
          section.rule ?? "",
        ]),
      ].join("\n"),
    }));
    if (!named) return { status: "not_found" };
    const items = await keepItems(gate, view.accountEmail, result.items);
    const ids = new Set(items.map(({ threadId }) => threadId));
    return {
      ...result,
      items,
      view: {
        ...view,
        sections: view.sections.map((section) => ({
          ...section,
          itemIds: section.itemIds.filter((id) => ids.has(id)),
        })),
        ...(view.match
          ? {
              match: {
                threadIds: view.match.threadIds.filter((id) => ids.has(id)),
                exclusions: [],
              },
            }
          : {}),
        ...(view.repliedThreadIds
          ? {
              repliedThreadIds: view.repliedThreadIds.filter((id) =>
                ids.has(id),
              ),
            }
          : {}),
      },
    };
  },
  "list-auto-archive-log": async (
    result: { entries: AutoArchiveLogEntry[] },
    { args, gate, ownerEmail },
  ) => {
    const kept = new Set(
      (
        await gate.keepThreads(
          await resolveAutoArchiveAccount(
            ownerEmail,
            text(args.accountEmail) || undefined,
          ),
          result.entries.map(({ threadId, fromName, fromEmail, subject }) => ({
            threadId,
            from: fromName,
            fromEmail,
            subject,
          })),
        )
      ).map(({ threadId }) => threadId),
    );
    return {
      ...result,
      entries: result.entries.filter(({ threadId }) => kept.has(threadId)),
    };
  },
  "list-gmail-drafts": async (result: GmailDraftListPage, { gate }) => {
    const { resultSizeEstimate: _estimate, ...page } = result;
    return {
      ...page,
      drafts: await gate.keep(result.drafts, (draft) =>
        demoMessageItem({
          ...draft,
          id: draft.messageId,
          bodyText: draft.snippet,
        }),
      ),
    };
  },
  "get-gmail-draft": async (result: DemoMessageRow, { args, gate }) => {
    const [kept] = await gate.keep([result], (draft) =>
      demoMessageItem({ ...draft, id: text(args.id) }),
    );
    return kept ?? notFound();
  },
  "list-scheduled-gmail-sends": async (
    result: {
      items: Array<{ id: string; subject: string; recipients: string[] }>;
    },
    { gate },
  ) => ({
    ...result,
    items: await gate.keep(result.items, (send) => ({
      id: send.id,
      senders: [],
      participants: send.recipients,
      content: [send.subject, ...send.recipients].join("\n"),
    })),
  }),
  "list-mail-thread-comments": async (
    result: { comments: MailThreadComment[] },
    { gate },
  ) => ({
    ...result,
    comments: await gate.keep(result.comments, (comment) => ({
      id: comment.id,
      senders: [comment.authorEmail],
      content: comment.body,
    })),
  }),
  "send-gmail-draft": async (result: { sent?: unknown }) => {
    const { sent: _sent, ...rest } = result;
    return rest;
  },
} satisfies Record<
  string,
  (result: never, context: FilterContext) => Promise<unknown>
>;

async function openedThreadRow(
  result: { accountEmail: string; threadId: string; item: InboxThreadItem },
  { gate, ownerEmail }: FilterContext,
) {
  const [row] = await keepItems(gate, result.accountEmail, [result.item]);
  if (row) return { ...result, item: row };
  const detail = await runAsGmailOpen("open:thread", () =>
    getGmailThread({
      ownerEmail,
      accountEmail: result.accountEmail,
      threadId: result.threadId,
    }),
  );
  const { messages } = await gate.keepMessages(detail);
  const newest = messages[messages.length - 1];
  if (!newest) notFound();
  const { id, threadId, isUnread, isStarred, labels } = result.item;
  return {
    ...result,
    item: {
      id,
      threadId,
      from: newest.from,
      fromEmail: newest.fromEmail,
      participantCount: 1,
      messageCount: 1,
      subject: newest.subject ?? "",
      snippet: "",
      date: newest.date,
      isUnread,
      isStarred,
      labels,
    } satisfies InboxThreadItem,
  };
}

async function filterAiSplit(
  result: EvaluateAiSplitBatchResult,
  { gate }: FilterContext,
) {
  const matchedItems = await keepItems(
    gate,
    result.accountEmail,
    result.matchedItems,
  );
  return {
    ...result,
    matchedItems,
    totalCandidates: matchedItems.length,
    evaluatedCount: matchedItems.length,
    decidedCount: matchedItems.length,
  };
}

const FILTERED_AT_SOURCE = [
  "match-and-act",
  "confirm-mail-chat-change",
  "decide-mail-pending-change",
  "list-mail-pending-changes",
  "read-mail-summary-input",
] as const;

const BLOCKED = [
  "create-bot-whisper",
  "get-draft-style",
  "get-gmail-attachment",
  "get-gmail-forward-attachments",
  "get-gmail-thread-data",
  "get-shared-mail-conversation",
  "list-bot-whispers",
  "mods-access",
  "mods-catalog",
  "mods-create-draft",
  "mods-install",
  "mods-layout",
  "mods-manage-install",
  "mods-moderate",
  "mods-record",
  "mods-retry-review",
  "mods-set-record",
  "mods-submit",
  "prefetch-mail-thread",
  "preview-auto-archive-rule",
  "read-bot-whisper-input",
  "seed-mail-demo-split",
  "share-mail-draft",
  "share-mail-thread",
  "sync-mail-cache",
] as const;

const OPEN = [
  "activate-mail-summary",
  "adopt-gmail-connection",
  "add-mail-split",
  "block-gmail-sender",
  "bootstrap-watches",
  "cancel-scheduled-gmail-send",
  "complete-mail-split-onboarding",
  "create-availability-link",
  "create-gmail-label",
  "create-mail-draft-suggestion",
  "delete-gmail-label",
  "delete-mail-snippet",
  "disconnect-mail-account",
  "discard-pending-mail-draft",
  "dismiss-bot-whisper",
  "dismiss-mail-summary-education",
  "enqueue-gmail-outbox",
  "find-meet-with-times",
  "flush-gmail-outbox",
  "flush-scheduled-gmail-sends",
  "get-ai-priority",
  "get-calendar-invite-response",
  "get-calendar-oauth-availability",
  "get-calendar-visibility",
  "get-demo-mode",
  "get-draft-sharing",
  "get-experience-profile",
  "get-feature-flags",
  "get-gmail-call-census",
  "get-gmail-oauth-availability",
  "get-gmail-outbox-status",
  "get-gmail-outbox-thread-state",
  "get-inbox-density",
  "get-jev-availability",
  "get-last-used-mail-account",
  "get-mail-account-preferences",
  "get-mail-account-signatures",
  "get-mail-auto-advance",
  "get-mail-auto-bcc-settings",
  "get-mail-auto-label-settings",
  "get-mail-connection-state",
  "get-mail-delivery-settings",
  "get-mail-draft-deferred",
  "get-mail-identity-aliases",
  "get-mail-inbox-progress",
  "get-mail-knowledge",
  "get-mail-mailbox-established",
  "get-mail-motion-settings",
  "get-mail-muted-state",
  "get-mail-onboarding-state",
  "get-mail-preferences",
  "get-mail-quick-tips",
  "get-mail-share-state",
  "get-mail-split-config",
  "get-mail-summary-preferences",
  "get-mail-summary-selection",
  "get-mail-vacation-settings",
  "get-mail-workflow-settings",
  "get-priority-instructions",
  "get-replica-skin-access",
  "list-booking-pages",
  "list-calendar-events",
  "list-gmail-labels",
  "list-gmail-sender-controls",
  "list-local-calendar-events",
  "list-mail-outbox-operations",
  "list-mail-snippets",
  "list-shared-sample-drafts",
  "list-whisper-bots",
  "manage-booking-page",
  "manage-calendar-event",
  "manage-custom-view",
  "manage-demo-mode",
  "manage-draft-sharing",
  "manage-gmail-draft",
  "manage-gmail-thread",
  "manage-local-calendar-event",
  "manage-whisper-bot",
  "navigate",
  "post-mail-thread-comment",
  "prepare-mail-summary",
  "record-bulk-action",
  "record-mail-snippet-use",
  "record-priority-feedback",
  "remember-mail-account",
  "remember-mail-contact",
  "remove-mail-knowledge",
  "remove-mail-split",
  "reply-to-bot-whisper",
  "reset-mail-demo",
  "resolve-failed-mail-writes",
  "respond-to-calendar-invite",
  "save-mail-knowledge",
  "save-mail-snippet",
  "schedule-gmail-send",
  "seed-qa-github-mail",
  "select-mail-threads",
  "send-gmail-message",
  "set-bot-whisper-mod",
  "set-calendar-visibility",
  "set-experience-profile",
  "set-reminder-label-identity",
  "set-sample-importance",
  "set-unanswered-questions-mod",
  "unblock-gmail-sender",
  "undo-auto-archive",
  "undo-bulk-action",
  "unshare-mail-draft",
  "unshare-mail-thread",
  "unsubscribe-gmail-sender",
  "update-bulk-action",
  "update-calendar-meet-with",
  "update-inbox-density",
  "update-mail-account-preferences",
  "update-mail-account-signature",
  "update-mail-auto-advance",
  "update-mail-auto-bcc-settings",
  "update-mail-auto-label-settings",
  "update-mail-draft-deferred",
  "update-mail-inbox-progress",
  "update-mail-motion-settings",
  "update-mail-onboarding-state",
  "update-mail-preferences",
  "update-mail-quick-tips",
  "update-mail-split-config",
  "update-mail-vacation-settings",
  "update-mail-workflow-settings",
  "update-priority-instructions",
  "update-sample-split-preferences",
  "update-sample-triage",
  "validate-mail-summary",
] as const;

export const MAIL_DEMO_POLICIES: ReadonlyMap<string, MailDemoPolicy> = new Map<
  string,
  MailDemoPolicy
>([
  ...OPEN.map((name) => [name, "open"] as const),
  ...BLOCKED.map((name) => [name, "blocked"] as const),
  ...FILTERED_AT_SOURCE.map((name) => [name, "filtered-at-source"] as const),
  ...(Object.entries(FILTERS) as Array<[string, MailDemoPolicy]>),
]);

const CORE_ACTIONS_IN_DEMO_MODE: ReadonlySet<string> = new Set([
  "change-appearance",
  "decisions-status",
  "describe-models",
  "get-actions-batch",
  "get-agentkit-capabilities",
  "get-auth-methods",
  "get-builder-credit-status",
  "get-builder-credit-usage",
  "get-builder-referral-info",
  "get-chatgpt-subscription-status",
  "get-experiments",
  "get-file-storage",
  "get-hosted-harness-config",
  "get-lab-states",
  "get-labs",
  "get-labs-show-all",
  "get-launchdarkly-flags",
  "get-localization-preference",
  "get-provider-models",
  "get-scheduled-trigger-status",
  "get-skill-choice-counts",
  "get-skill-choices",
  "get-theme-family",
  "get-usage-metrics",
  "get-user-profile",
  "list-chatgpt-subscription-accounts",
  "list-feature-flags",
  "list-google-accounts",
  "list-mcp-client-connections",
  "list-model-providers",
  "list-organization-members",
  "list-workspace-connection-scopes",
  "list-workspace-icons",
  "mint-turn-grant",
  "select-chatgpt-subscription-account",
  "set-experiment",
  "set-feature-flag",
  "set-lab",
  "set-labs-show-all",
  "set-localization-preference",
  "set-skill-mark",
  "set-skill-switch",
  "set-theme-family",
  "sync-google-connections",
  "update-user-profile",
]);

type RunnableEntry = {
  run: (args: Args, ...rest: unknown[]) => unknown;
};

export function guardMailDemoMode<T extends Record<string, unknown>>(
  registry: T,
): T {
  const guarded: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(registry)) {
    const policy =
      MAIL_DEMO_POLICIES.get(name) ??
      (CORE_ACTIONS_IN_DEMO_MODE.has(name) ? "open" : "blocked");
    const entry = raw as Partial<RunnableEntry>;
    if (
      policy === "open" ||
      policy === "filtered-at-source" ||
      typeof entry.run !== "function"
    ) {
      guarded[name] = raw;
      continue;
    }
    const run = entry.run;
    guarded[name] = {
      ...entry,
      run: async (args: Args, ...rest: unknown[]) => {
        const ownerEmail = getRequestUserEmail();
        const call = (input: Args) =>
          Promise.resolve(run.call(entry, input, ...rest));
        if (!ownerEmail) return call(args);
        if (policy === "blocked") {
          const refuseInDemoMode = async () => {
            if (await readMailDemoGate(ownerEmail))
              fail("This isn't available in Demo mode.", {
                errorCode: "demo_mode",
                statusCode: 409,
              });
          };
          await refuseInDemoMode();
          const result = await call(args);
          await refuseInDemoMode();
          return result;
        }
        const result = await call(args);
        const gate = await readMailDemoGate(ownerEmail);
        return gate
          ? policy(result as never, {
              args,
              ownerEmail,
              gate,
              rerun: call,
            })
          : result;
      },
    };
  }
  return guarded as T;
}

const CORE_TOOLS_IN_DEMO_MODE = new Set([
  "docs-search",
  "refresh-screen",
  "suggest-follow-ups",
  "tool-search",
]);

export async function limitToolsInDemoMode<
  Surface extends { allowedActionNames: readonly string[] },
>(surface: Surface, ownerEmail: string | null): Promise<Surface> {
  if (!ownerEmail || !(await readMailDemoGate(ownerEmail))) return surface;
  return {
    ...surface,
    allowedActionNames: surface.allowedActionNames.filter(
      (name) =>
        CORE_TOOLS_IN_DEMO_MODE.has(name) ||
        (MAIL_DEMO_POLICIES.get(name) ?? "blocked") !== "blocked",
    ),
  };
}

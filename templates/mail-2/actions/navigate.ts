import { defineAction, fail } from "@agent-native/core/action";
import { navigationIntentSchema } from "@agent-native/core/application-state";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { getRequestUserEmail } from "@agent-native/core/server";
import {
  customViewInputSchema,
  customViewReceiptSchema,
} from "@agent-native/toolkit/app/house/custom-views";
import { z } from "zod";

import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  showComposeInView,
  showDraftInCompose,
} from "../server/lib/mail-draft-navigation.js";
import { writeMailNavigationCommand } from "../server/lib/mail-navigation-command.js";
import { mailOpenUrl } from "../server/lib/mail-open-url.js";
import { readMailSplitSettings } from "../server/lib/mail-split-settings.js";
import {
  GmailRecipientSchema,
  OUTGOING_BODY_MAX_CHARS,
} from "../shared/gmail-outbox.js";
import {
  INBOX_SEARCH_QUERY_MAX_LENGTH,
  INBOX_SPLIT_ID_SCHEMA,
} from "../shared/inbox-threads.js";
import { isInboxSplitId } from "../shared/inbox-threads.js";
import { mailDraftPath } from "../shared/mail-draft-path.js";
import {
  normalizeRecipientAddress,
  splitRecipientList,
} from "../shared/mail-recipient.js";
import { stripMailSearchQueryFromPath } from "../shared/mail-search-query.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";
import { SAMPLE_THREAD_ID_PATTERN } from "../shared/sample-thread-time.js";

const EmptyOrNullSchema = z
  .union([z.string().trim().max(0), z.null()])
  .transform(() => undefined);
const NavRecipientSchema = z
  .string()
  .max(1000)
  .transform(normalizeRecipientAddress)
  .pipe(GmailRecipientSchema);
const NavEmailArraySchema = z.array(NavRecipientSchema).max(100);
const NavOptionalEmailListSchema = z
  .union([
    NavEmailArraySchema,
    z
      .string()
      .max(10_000)
      .transform(splitRecipientList)
      .pipe(NavEmailArraySchema)
      .transform((list) => (list.length > 0 ? list : undefined)),
    z.null().transform(() => undefined),
  ])
  .optional();

const schema = z
  .object({
    view: z
      .enum(["mail", "calendar", "settings"])
      .optional()
      .describe(
        'Destination to open: "mail" and "calendar" open the /home workspace; "settings" opens the shared app Settings page.',
      ),
    customView: customViewInputSchema
      .optional()
      .describe(
        "Open a temporary curated Mail list with exact thread IDs. Use the accountEmail from the list results.",
      ),
    path: z
      .string()
      .optional()
      .describe(
        "Optional URL path override for an in-app destination; Mail search q parameters are removed.",
      ),
    splitId: z
      .union([INBOX_SPLIT_ID_SCHEMA, EmptyOrNullSchema])
      .optional()
      .describe(
        "Mail split externalId (or id) returned by the connected account.",
      ),
    priority: z
      .boolean()
      .optional()
      .describe(
        'Show the cached inbox with Jev priority stamps sorted from highest to lowest. For "what is important in my inbox", use with splitId: "important".',
      ),
    threadId: z
      .union([z.string().trim().min(1).max(256), EmptyOrNullSchema])
      .optional()
      .describe(
        'Inbox conversation ID. Opens that conversation only with openThread, intent: "open", compose, or a reply draftId; otherwise it is ignored so the user stays on the list.',
      ),
    openThread: z
      .boolean()
      .optional()
      .describe(
        "Set true only when the user explicitly asked to open this one conversation. Never for list questions (what is important, emails from X, anything urgent): show the list with customView, splitId, folder, label or searchQuery.",
      ),
    preserveUnread: z
      .boolean()
      .optional()
      .describe(
        "Preserve unread status when opening a conversation the user asked to leave unchanged.",
      ),
    intent: navigationIntentSchema,
    folder: z
      .enum([
        "inbox",
        "sent",
        "all",
        "starred",
        "scheduled",
        "reminders",
        "snippets",
        "muted",
        "spam",
        "trash",
        "done",
        "auto-archived",
        "drafts",
        "knowledge-base",
      ])
      .optional()
      .describe("Open a Mail folder by name instead of a split."),
    label: z
      .union([z.string().trim().min(1).max(225), EmptyOrNullSchema])
      .optional()
      .describe("Open the conversations carrying this Gmail label name."),
    filters: z
      .enum(["unread", "important", "starred", "noreply"])
      .optional()
      .describe(
        'Open the Mail list with this active list filter: unread, important, starred, or noreply (no-reply senders). With filters: "unread" and no splitId/folder/label, opens All Mail so unread conversations outside Important are visible.',
      ),
    searchQuery: z
      .union([
        z.string().trim().min(1).max(INBOX_SEARCH_QUERY_MAX_LENGTH),
        EmptyOrNullSchema,
      ])
      .optional()
      .describe(
        "Run this Gmail search in the Mail pane (opens /search/<query>). Use this when asked to open full search results. With threadId, also opens that conversation from the results.",
      ),
    draftId: z
      .union([z.string().trim().min(1).max(256), EmptyOrNullSchema])
      .optional()
      .describe(
        "Gmail draft ID (from manage-gmail-draft or list-gmail-drafts) to open in the compose pane. Pass threadId too for a reply draft.",
      ),
    compose: z
      .enum(["reply", "reply-all", "forward", "new"])
      .optional()
      .describe(
        'With threadId: open that conversation with the in-place reply, reply-all or forward composer open (no page reload), optionally with cc and bcc recipients. "new" (no threadId) opens a new docked composer prefilled from to, cc, bcc, subject and body. Nothing is sent. Only call view-screen later if you need to read back user edits.',
      ),
    to: NavOptionalEmailListSchema.describe(
      'With compose "new": recipient email addresses for To.',
    ),
    cc: NavOptionalEmailListSchema.describe(
      'With compose "new" or a reply: recipient email addresses for Cc.',
    ),
    bcc: NavOptionalEmailListSchema.describe(
      'With compose "new" or a reply: recipient email addresses for Bcc.',
    ),
    from: z
      .union([z.string().trim().email().max(320), EmptyOrNullSchema])
      .optional()
      .describe(
        'With compose "new": the sendable identity alias to send from, read from get-mail-identity-aliases. Defaults to the account address.',
      ),
    subject: z
      .union([z.string().max(998), z.null().transform(() => undefined)])
      .optional()
      .describe('With compose "new": the subject line.'),
    body: z
      .union([
        z.string().max(OUTGOING_BODY_MAX_CHARS),
        z.null().transform(() => undefined),
      ])
      .optional()
      .describe(
        "With compose: plain text to prefill the composer body. The user reviews and sends it; it is never sent for them.",
      ),
    bodyText: z
      .union([
        z.string().max(OUTGOING_BODY_MAX_CHARS),
        z.null().transform(() => undefined),
      ])
      .optional()
      .describe("Alias for body."),
    accountEmail: z
      .union([z.string().trim().email(), EmptyOrNullSchema])
      .optional()
      .describe(
        "Gmail account for the draft or Custom View; defaults to the last used.",
      ),
    panel: z
      .enum(["contact", "settings", "calendar"])
      .optional()
      .describe(
        'Optional Mail side panel: "contact", "settings", or "calendar" (calendar needs the Calendar lab).',
      ),
    askAi: z.boolean().optional().describe("Open the Ask AI dock when true."),
    calendarDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Calendar date to open in YYYY-MM-DD form."),
    calendarView: z
      .enum(["day", "week"])
      .optional()
      .describe('Calendar layout to open: "day" or "week".'),
  })
  .transform((value) => {
    const body = value.body ?? value.bodyText;
    return {
      ...value,
      ...(body !== undefined ? { body } : {}),
    };
  });

const outputSchema = z.object({
  navigated: z
    .literal(false)
    .describe("Always false: this call cannot see the user's screen."),
  status: z
    .enum(["requested", "kept"])
    .describe(
      "requested: Mail was asked to show the target. kept: nothing was asked to change; see reason.",
    ),
  reason: z.enum(["no-mail-tab", "open-not-requested"]).optional(),
  message: z.string().optional(),
  view: z.string().optional(),
  path: z.string(),
  viewId: z.string().optional(),
  openUrl: z
    .string()
    .optional()
    .describe(
      "Link to the requested view; give it to the user. Absent for a composer, whose text no link carries.",
    ),
  items: z.array(z.object({ id: z.string(), url: z.string() })).optional(),
  missingIds: z.array(z.string()).optional(),
  receipt: customViewReceiptSchema.optional(),
  expiresAt: z.string().optional(),
  threadId: z.string().optional(),
  threadRequested: z.boolean().optional(),
  skipped: z.boolean().optional(),
  draftId: z.string().optional(),
  accountEmail: z.string().optional(),
  compose: z.string().optional(),
  from: z.string().optional(),
  cc: z.array(z.string()).optional(),
  bcc: z.array(z.string()).optional(),
  folder: z.string().optional(),
  filters: z.string().optional(),
  searchQuery: z.string().optional(),
});

const REQUESTED = { navigated: false, status: "requested" } as const;
const KEPT = { navigated: false, status: "kept", skipped: true } as const;

function noMailTabResult(
  path: string,
  details: { folder?: string; filters?: string; searchQuery?: string },
) {
  return {
    ...KEPT,
    reason: "no-mail-tab" as const,
    message:
      "No open Mail tab was available, so Mail was not navigated. openUrl opens the requested view.",
    path: "",
    openUrl: mailOpenUrl(path),
    threadRequested: false,
    ...details,
  };
}

export default defineAction({
  description:
    "Start a new email, heads-up, or draft ({ compose: 'new', to, subject, body? }, no user-turn grant): when the user asks to start a draft without giving a recipient or content, call { compose: 'new' } immediately so they can continue in the blank composer instead of asking follow-up questions. Use this first for 'email everyone in a meeting', 'heads up email', or 'draft a note to attendees', or open a reply ({ threadId, compose: 'reply' | 'reply-all' | 'forward', body? }) in Mail's unsaved composer without saving a Gmail draft or sending; never click Compose/Reply, and do not call view-screen afterwards unless reading back user edits. Also opens the Mail inbox, Calendar, or shared app Settings page via the /home workspace destination; optional fields select a Mail split, folder, Gmail label, active list filter, search query, conversation (threadId with openThread: true or intent: 'open'), saved draft (draftId, with threadId for a reply) or panel, or a Calendar date/view. For “what’s important?” open Priority with splitId: important and priority: true. For “what do I need to reply to?”, “has Sami messaged me?”, or other curated lists, call customView with the exact threads you will name and link every named thread using its returned items[].url. Report missingIds as absent from the synced copy. Custom Views expire after 24 hours and return links even if no tab is open. A result reports a request, not what is on screen: never tell the user a view is open or visible, and give them openUrl when it is returned. A path can override the destination URL. Agent-only (no browser control by design; navigation is the UI itself). Before generating an email or reply body, call get-draft-style once for the selected account unless the user set a tone. Use examples for style only. Open blank composers and insert user-supplied text directly.",
  schema,
  outputSchema,
  outputErrorStrategy: "strict",
  mcpOutputSchema: true,
  http: false,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  run: async (rawInput) => {
    if (rawInput.customView) {
      const { openMailCustomView } =
        await import("../server/lib/mail-custom-views.js");
      return openMailCustomView(rawInput.customView, rawInput.accountEmail);
    }
    const opensThread =
      rawInput.openThread === true ||
      rawInput.intent === "open" ||
      Boolean(rawInput.compose && rawInput.compose !== "new") ||
      Boolean(rawInput.draftId);
    const { openThread: _openThread, intent: _intent, ...rest } = rawInput;
    const input = rest;
    const heldThread = Boolean(rawInput.threadId) && !opensThread;
    const shownThreadId = opensThread ? input.threadId : undefined;
    const threadRequested = Boolean(shownThreadId);
    // A thread, split or date names its destination, so callers may leave out view.
    const args = { ...input, view: input.view ?? impliedView(input) };
    if (args.draftId) {
      const ownerEmail = getRequestUserEmail();
      if (!ownerEmail) {
        fail("Sign in to open a draft.", {
          errorCode: "unauthenticated",
          statusCode: 401,
        });
      }
      const accountEmail =
        args.accountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const shown = await showDraftInCompose({
        accountEmail,
        draftId: args.draftId,
        threadId: args.threadId,
      });
      if (!shown.shown) {
        fail(`Could not open the draft: ${shown.reason}`, {
          errorCode: "navigation_failed",
          statusCode: 500,
        });
      }
      const path = mailDraftPath({
        accountEmail,
        draftId: args.draftId,
        threadId: args.threadId,
      });
      return {
        ...REQUESTED,
        view: "mail",
        path,
        openUrl: mailOpenUrl(path),
        draftId: args.draftId,
        ...(args.threadId ? { threadId: args.threadId } : {}),
      };
    }
    if (args.body !== undefined && !args.compose) {
      fail("body needs compose (new, reply, reply-all or forward).", {
        errorCode: "invalid_navigation",
      });
    }
    if (
      !args.compose &&
      (args.to ||
        args.cc ||
        args.bcc ||
        args.subject !== undefined ||
        args.from)
    ) {
      fail('to, cc, bcc, from and subject need compose "new".', {
        errorCode: "invalid_navigation",
      });
    }
    if (
      args.compose &&
      args.compose !== "new" &&
      (args.to || args.subject !== undefined || args.from)
    ) {
      fail('to, from and subject need compose "new".', {
        errorCode: "invalid_navigation",
      });
    }
    if (args.compose === "new" && args.threadId) {
      fail('compose "new" starts a new email and cannot take a threadId.', {
        errorCode: "invalid_navigation",
      });
    }
    if (args.compose && args.compose !== "new" && !args.threadId) {
      fail("compose needs the threadId of the conversation to reply to.", {
        errorCode: "invalid_navigation",
      });
    }
    if (args.compose && args.searchQuery) {
      fail("compose cannot be combined with searchQuery.", {
        errorCode: "invalid_navigation",
      });
    }
    if (args.searchQuery) {
      const path = `/search/${encodeURIComponent(args.searchQuery)}${
        shownThreadId ? `/thread/${encodeURIComponent(shownThreadId)}` : ""
      }${shownThreadId && args.preserveUnread ? `?preserveUnread=${encodeURIComponent(shownThreadId)}` : ""}`;
      const written = await writeMailNavigationCommand(
        {
          view: "mail",
          path,
          _writeId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        true,
      );
      if (!written)
        return noMailTabResult(path, { searchQuery: args.searchQuery });
      return {
        ...REQUESTED,
        view: "mail",
        path,
        openUrl: mailOpenUrl(path),
        searchQuery: args.searchQuery,
        ...(shownThreadId ? { threadId: shownThreadId } : {}),
        threadRequested,
      };
    }
    if (
      heldThread &&
      !input.view &&
      !input.path &&
      !impliedView({ ...input, threadId: undefined })
    ) {
      return {
        ...KEPT,
        reason: "open-not-requested" as const,
        message:
          "Not opened: the user stays on their current list. Pass openThread: true only if they asked to open this conversation.",
        path: "",
        threadId: rawInput.threadId,
        threadRequested: false,
      };
    }
    if (!args.view && !args.path) {
      fail("Provide a Mail, Calendar, or Settings destination or a path.", {
        errorCode: "invalid_navigation",
      });
    }

    const resolvedSplitId =
      args.view === "mail" && args.splitId && isInboxSplitId(args.splitId)
        ? await resolveSplitExternalId(args.splitId, args.accountEmail)
        : args.splitId;
    const resolvedArgs = {
      ...args,
      ...(resolvedSplitId !== undefined ? { splitId: resolvedSplitId } : {}),
    };
    const normalizedPathInput =
      args.path && args.view === "mail"
        ? await resolveSplitParamInPath(args.path, args.accountEmail)
        : args.path;
    const rawPath = stripMailSearchQueryFromPath(
      normalizedPathInput ??
        destinationPath({ ...resolvedArgs, threadId: shownThreadId }),
    );
    const path =
      args.path && !opensThread
        ? stripUnrequestedThreadFromPath(rawPath)
        : rawPath;
    const composeSeed =
      args.compose === "new"
        ? {
            to: args.to ?? [],
            cc: args.cc ?? [],
            bcc: args.bcc ?? [],
            subject: args.subject ?? "",
            ...(args.from ? { from: args.from } : {}),
          }
        : args.compose
          ? {
              ...(args.cc ? { cc: args.cc } : {}),
              ...(args.bcc ? { bcc: args.bcc } : {}),
            }
          : {};
    const navigation: Record<string, string | string[] | boolean> = {
      ...(resolvedArgs.view ? { view: resolvedArgs.view } : {}),
      path,
      ...(resolvedArgs.accountEmail
        ? { accountEmail: resolvedArgs.accountEmail }
        : {}),
      ...(resolvedArgs.view === "mail" &&
      resolvedArgs.splitId &&
      isInboxSplitId(resolvedArgs.splitId)
        ? { splitId: resolvedArgs.splitId }
        : {}),
      ...(resolvedArgs.view === "mail" && resolvedArgs.priority
        ? { priority: true }
        : {}),
      ...(args.compose ? { compose: args.compose } : {}),
      ...(args.compose && args.body !== undefined ? { body: args.body } : {}),
      ...composeSeed,
      _writeId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
    if (args.compose) {
      await showComposeInView(navigation, {
        path,
        compose: args.compose,
        ...(shownThreadId ? { threadId: shownThreadId } : {}),
        ...(args.body !== undefined ? { body: args.body } : {}),
        ...composeSeed,
      });
    } else {
      const written = await writeMailNavigationCommand(
        navigation,
        opensThread || Boolean(navigation.splitId),
      );
      if (!written)
        return noMailTabResult(path, {
          ...(args.folder ? { folder: args.folder } : {}),
          ...(args.label ? { folder: `label:${args.label}` } : {}),
          ...(args.filters ? { filters: args.filters } : {}),
        });
    }
    return {
      ...REQUESTED,
      ...(args.view ? { view: args.view } : {}),
      path,
      ...(args.compose ? {} : { openUrl: mailOpenUrl(path) }),
      ...(args.accountEmail ? { accountEmail: args.accountEmail } : {}),
      ...(shownThreadId ? { threadId: shownThreadId } : {}),
      threadRequested,
      ...(args.compose ? { compose: args.compose } : {}),
      ...(args.from ? { from: args.from } : {}),
      ...(args.cc ? { cc: args.cc } : {}),
      ...(args.bcc ? { bcc: args.bcc } : {}),
      ...(args.folder ? { folder: args.folder } : {}),
      ...(args.label ? { folder: `label:${args.label}` } : {}),
      ...(args.filters ? { filters: args.filters } : {}),
    };
  },
});

function impliedView(
  args: z.infer<typeof schema>,
): z.infer<typeof schema>["view"] {
  if (
    args.threadId ||
    args.splitId ||
    args.folder ||
    args.label ||
    args.filters ||
    args.draftId ||
    args.accountEmail ||
    args.compose === "new" ||
    args.searchQuery ||
    args.panel ||
    args.askAi
  )
    return "mail";
  if (args.calendarDate || args.calendarView) return "calendar";
  return undefined;
}

function destinationPath(args: z.infer<typeof schema>): string {
  if (args.view === "settings") return buildSettingsRoute("app");
  if (args.view !== "mail" && args.view !== "calendar") {
    fail("A supported destination is required to build a path.", {
      errorCode: "invalid_navigation",
    });
  }

  const params = new URLSearchParams({ destination: args.view });
  if (args.accountEmail) params.set("account", args.accountEmail);
  if (args.view === "mail") {
    if (
      args.accountEmail === SAMPLE_MAIL_ACCOUNT ||
      (args.threadId !== undefined &&
        SAMPLE_THREAD_ID_PATTERN.test(args.threadId))
    ) {
      params.set("sample", "1");
    }
    if (args.priority) params.set("priority", "1");
    if (args.splitId && isInboxSplitId(args.splitId)) {
      params.set("split", args.splitId);
    }
    const effectiveFolder =
      args.folder ??
      (args.filters === "unread" &&
      !args.splitId &&
      !args.label &&
      !args.priority
        ? "all"
        : undefined);
    if (effectiveFolder) params.set("folder", effectiveFolder);
    else if (args.label) params.set("folder", `label:${args.label}`);
    if (args.filters) params.set("filters", args.filters);
    if (args.threadId) {
      params.set("selected", args.threadId);
      params.set("thread", args.threadId);
      if (args.preserveUnread) params.set("preserveUnread", args.threadId);
    }
    if (args.panel) params.set("panel", args.panel);
    if (args.askAi) params.set("askAi", "1");
  } else {
    if (args.calendarDate) params.set("date", args.calendarDate);
    if (args.calendarView) params.set("view", args.calendarView);
  }
  return `/home?${params.toString()}`;
}

const BUILTIN_SPLIT_IDS = new Set(["important", "other", "inbox"]);

async function resolveSplitExternalId(
  splitId: string,
  requestedAccountEmail?: string,
): Promise<string> {
  if (BUILTIN_SPLIT_IDS.has(splitId)) return splitId;
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return splitId;
  try {
    const resolvedAccount =
      requestedAccountEmail ??
      (
        (await resolveDefaultMailAccount(ownerEmail)) as
          | { accountEmail?: string }
          | undefined
      )?.accountEmail;
    if (!resolvedAccount) return splitId;
    const settings = (await readMailSplitSettings(
      ownerEmail,
      resolvedAccount,
    )) as { splits?: Array<{ id: string; externalId: string }> } | undefined;
    if (!settings?.splits) return splitId;
    if (settings.splits.some((split) => split.externalId === splitId)) {
      return splitId;
    }
    const byId = settings.splits.find((split) => split.id === splitId);
    return byId ? byId.externalId : splitId;
  } catch (error) {
    console.warn("[mail] split navigation id lookup failed", error);
    return splitId;
  }
}

async function resolveSplitParamInPath(
  path: string,
  requestedAccountEmail?: string,
): Promise<string> {
  const hashIndex = path.indexOf("#");
  const route = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const queryIndex = route.indexOf("?");
  if (queryIndex === -1) return path;
  const params = new URLSearchParams(route.slice(queryIndex + 1));
  const rawSplit = params.get("split")?.trim();
  if (!rawSplit || !isInboxSplitId(rawSplit)) return path;
  const resolved = await resolveSplitExternalId(
    rawSplit,
    requestedAccountEmail,
  );
  if (resolved === rawSplit) return path;
  params.set("split", resolved);
  return `${route.slice(0, queryIndex)}?${params.toString()}${hash}`;
}

function stripUnrequestedThreadFromPath(path: string): string {
  const hashIndex = path.indexOf("#");
  const route = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const queryIndex = route.indexOf("?");
  const pathname = queryIndex === -1 ? route : route.slice(0, queryIndex);
  const params = new URLSearchParams(
    queryIndex === -1 ? "" : route.slice(queryIndex + 1),
  );
  if (params.has("draftId")) return path;
  params.delete("thread");
  params.delete("threadId");
  params.delete("selected");
  const search = params.toString();
  const listPath = pathname.replace(
    /(\/search\/[^/]+)\/thread\/[^/]+\/?$/,
    "$1",
  );
  return `${listPath}${search ? `?${search}` : ""}${hash}`;
}

import { defineAction } from "@agent-native/core/action";
import {
  readAppState,
  readAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  selectThreadContact,
  visibleContactMessages,
} from "../server/lib/contact-selection.js";
import { readDurableThreadMetadata } from "../server/lib/gmail-thread-metadata-cache.js";
import { buildSampleInbox } from "../server/lib/inbox-fixtures.js";
import { readLastUsedMailAccount } from "../server/lib/mail-last-account.js";
import { resolveMailScreenStateTabId } from "../server/lib/mail-screen-state.js";
import { resolveOpenConversationThreadId } from "../server/lib/mail-selection-guard.js";
import { readMailSplitSettings } from "../server/lib/mail-split-settings.js";
import { overlaySampleInboxTriage } from "../server/lib/sample-mail-state.js";
import {
  CALENDAR_MEET_WITH_APP_STATE_KEY,
  sanitizeCalendarMeetWithSnapshot,
} from "../shared/calendar-meet-with.js";
import {
  CALENDAR_SELECTION_APP_STATE_KEY,
  sanitizeCalendarSelection,
} from "../shared/calendar-selection.js";
import {
  CALENDAR_VISIBILITY_APP_STATE_KEY,
  sanitizeCalendarVisibility,
} from "../shared/calendar-visibility.js";
import {
  isDefaultInboxSplitId,
  isInboxSplitId,
} from "../shared/inbox-threads.js";
import {
  MAIL_MULTI_SELECTION_APP_STATE_KEY,
  MailMultiSelectionSchema,
  readMailMultiSelection,
} from "../shared/mail-multi-selection.js";
import {
  isValidRecipientAddress,
  normalizeRecipientAddress,
  splitRecipientList,
} from "../shared/mail-recipient.js";
import {
  MOD_STORE_SURFACE_KEY,
  modStoreSurfaceSchema,
} from "../shared/mods.js";
import { SAMPLE_MAIL_ACCOUNT } from "../shared/sample-mail.js";

export default defineAction({
  description:
    "Agent-only read tool (the app renders this state itself; no browser control needed by design). Return an allowlisted route and navigation summary, including navigation.priority when the Priority inbox view is active, selected IDs, and overlay/composer metadata. In the calendar week view, navigation.selectedEvent identifies the event whose details are open with its eventId and occurrenceIndex. The navigation.hiddenCalendarIds list identifies calendars hidden in the rail. composer reports whether a composer is open, its mode (new, reply, reply-all, forward), threadId, draftId, messageId, recipients, subject and body including unsaved hand edits. When explicitly asked to send the open draft, call view-screen once and follow composer.note to stage that exact version for approval. Otherwise, use it to read or confirm a reply or draft the user is already editing, never to assume a new compose, email, or heads-up request is already done (open a fresh unsent composer with navigate { compose: 'new', to, subject, body } instead of reusing a prior draft). The summary omits raw search text. Fictional sample mail may include selected-row metadata. openThread holds the thread the user has open now (subject, sender, date, snippet): for connected Gmail it is read from the mailbox account the pane shows, not the last-used account, with no Gmail call and includes accountEmail; for fictional sample mail it is read from the local fixture. It is available:false with a reason when it is not cached or not in the current split; it is the user's current selection and wins over threads you opened earlier. For the full body call read-mail-thread. It cannot tell you what mail is in the inbox: for any inbox question or positional reply (\"the first email\", \"the latest email\"), call list-mail-for-chat instead of view-screen (which works without the Mail screen open), and do not call view-screen before or after starting a new email with navigate { compose: 'new' }. When the user has the right-hand contact panel open (navigation.panel is contact), openContact holds that contact's email and name so you can read it with get-contact-profile; pass openContact.email as contactEmail and openContact.threadId as threadId when the panel is bound to a conversation.",
  schema: z.object({}),
  http: false,
  readOnly: true,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    const stateTabId = await resolveMailScreenStateTabId();
    const readScreenState = async (
      key: string,
      options?: { fallbackToGlobal?: boolean },
    ) => {
      if (stateTabId === null) {
        return readAppStateForCurrentTab(key, options);
      }
      const value = await readAppState(`${key}:${stateTabId}`);
      if (value !== null || options?.fallbackToGlobal !== true) return value;
      return readAppState(key);
    };
    const navigation = await readScreenState("navigation");
    if (!navigation) {
      return {
        available: false,
        message:
          "No current screen state is available. For questions about the user's mail, call list-mail-for-chat; it reads Mail's cached copy and does not need the Mail screen.",
      };
    }

    const destination = navigation.destination ?? navigation.view;
    const [
      selection,
      multiSelection,
      workspace,
      composer,
      meetWith,
      calendarSelection,
      calendarVisibility,
      modStoreState,
    ] = await Promise.all([
      readScreenState("mail-selection"),
      readScreenState(MAIL_MULTI_SELECTION_APP_STATE_KEY, {
        fallbackToGlobal: true,
      }),
      readScreenState("mail-workspace"),
      readScreenState("mail-composer"),
      readScreenState(CALENDAR_MEET_WITH_APP_STATE_KEY),
      readScreenState(CALENDAR_SELECTION_APP_STATE_KEY),
      destination === "calendar" && navigation.calendarView === "week"
        ? readAppState(CALENDAR_VISIBILITY_APP_STATE_KEY).then(
            sanitizeCalendarVisibility,
          )
        : null,
      readScreenState(MOD_STORE_SURFACE_KEY),
    ]);
    const selectedMessageIds = Array.isArray(selection?.selectedMessageIds)
      ? selection.selectedMessageIds
          .filter(
            (id): id is string => typeof id === "string" && id.length <= 256,
          )
          .slice(0, 100)
      : [];
    const openOverlay =
      workspace?.openOverlay === "composer" ||
      workspace?.openOverlay === "command"
        ? workspace.openOverlay
        : null;
    const focusedComposerField =
      workspace?.focusedComposerField === "to" ||
      workspace?.focusedComposerField === "cc" ||
      workspace?.focusedComposerField === "bcc" ||
      workspace?.focusedComposerField === "subject" ||
      workspace?.focusedComposerField === "body"
        ? workspace.focusedComposerField
        : null;
    const meetWithSnapshot = sanitizeCalendarMeetWithSnapshot(meetWith);
    const calendarSelectionSnapshot =
      sanitizeCalendarSelection(calendarSelection);
    let activeAccountEmail =
      typeof navigation.accountEmail === "string" &&
      navigation.accountEmail.length <= 320
        ? navigation.accountEmail
        : undefined;
    if (!activeAccountEmail && destination === "mail") {
      if (ownerEmail) {
        try {
          activeAccountEmail =
            (await readLastUsedMailAccount(ownerEmail)).accountEmail ??
            undefined;
        } catch (error) {
          console.warn(
            "[mail] view-screen active account lookup failed",
            error,
          );
        }
      }
    }
    const composerSummary = summarizeComposer(
      composer,
      navigation.sample === true || selection?.source === "sample"
        ? undefined
        : activeAccountEmail,
    );
    const modStore = modStoreSurfaceSchema.safeParse(modStoreState);
    const screen: Record<string, unknown> = {
      navigation: {
        ...summarizeNavigation(navigation, activeAccountEmail),
        ...calendarVisibility,
      },
      mailSelection: {
        selectedThreadId:
          typeof selection?.selectedThreadId === "string" &&
          selection.selectedThreadId.length <= 256
            ? selection.selectedThreadId
            : null,
        selectedMessageIds,
        ...highlightedThreadsSummary(multiSelection),
        ...(selection?.source === "sample" || selection?.source === "gmail"
          ? { source: selection.source }
          : {}),
      },
      mailWorkspace: {
        openOverlay,
        composerDraftId:
          typeof workspace?.composerDraftId === "string" &&
          workspace.composerDraftId.length <= 256
            ? workspace.composerDraftId
            : null,
        focusedComposerField:
          openOverlay === "composer" ? focusedComposerField : null,
      },
      composer: composerSummary,
      calendarMeetWith: {
        attendees: meetWithSnapshot.attendees.map((attendee) => ({
          email: attendee.email,
        })),
        findTime: meetWithSnapshot.findTime,
      },
      calendarSelection: calendarSelectionSnapshot,
      ...(modStore.data?.tab ? { modStore: modStore.data } : {}),
    };
    const contactPanelVisible =
      navigation.panel !== "settings" && navigation.panel !== "calendar";
    if (contactPanelVisible) {
      screen.openContact = openContactFromComposer(composer);
    }
    const threadId =
      resolveOpenConversationThreadId({ selection, navigation }) ?? "";
    if (
      destination === "mail" &&
      navigation.sample !== true &&
      selection?.source !== "sample"
    ) {
      const [openThread, splitSummary] = await Promise.all([
        threadId
          ? readOpenGmailThread(
              threadId,
              activeAccountEmail,
              selectedMessageIds[0],
            )
          : Promise.resolve(undefined),
        readConfiguredMailSplits(activeAccountEmail),
      ]);
      if (openThread) {
        screen.openThread = openThread.thread;
        if (contactPanelVisible && screen.openContact == null) {
          screen.openContact = openThread.contact;
        }
      }
      if (splitSummary.available) {
        screen.splits = splitSummary.splits;
        if (splitSummary.newestSplit) {
          screen.newestSplit = splitSummary.newestSplit;
        }
      } else if (splitSummary.reason === "settings-unreadable") {
        screen.splitsUnavailableReason = splitSummary.reason;
      }
    }
    if (
      destination !== "mail" ||
      navigation.sample !== true ||
      selection?.source !== "sample" ||
      selection.selectedThreadId !== threadId ||
      !/^sample-(important|other)-\d{3}$/.test(threadId)
    ) {
      return screen;
    }

    const splitId =
      navigation.splitId === "inbox" ||
      isDefaultInboxSplitId(navigation.splitId)
        ? navigation.splitId
        : "important";
    const inbox = await overlaySampleInboxTriage(buildSampleInbox(splitId));
    const item = inbox.items.find(
      (candidate) =>
        candidate.threadId === threadId || candidate.id === threadId,
    );

    screen.selectedThread = item
      ? {
          status: "visible",
          source: "sample",
          threadId: item.threadId,
          from: item.from,
          subject: item.subject,
          date: item.date,
          isUnread: item.isUnread,
          isStarred: item.isStarred,
          labels: item.labels,
        }
      : {
          status: "not_returned_in_current_split",
          source: "sample",
          threadId,
        };

    screen.openThread = item
      ? {
          available: true,
          note: OPEN_THREAD_NOTE,
          source: "sample",
          accountEmail: SAMPLE_MAIL_ACCOUNT,
          threadId: item.threadId,
          subject: item.subject,
          from: { name: item.from, email: item.fromEmail },
          date: item.date,
          snippet: item.snippet.slice(0, OPEN_THREAD_SNIPPET_CHARS),
        }
      : {
          available: false,
          reason: "not-returned-in-current-split",
          source: "sample",
          accountEmail: SAMPLE_MAIL_ACCOUNT,
          threadId,
          note: OPEN_THREAD_NOTE,
        };

    return screen;
  },
});

function highlightedThreadsSummary(value: unknown): Record<string, unknown> {
  if (value === null || value === undefined)
    return { highlightedThreadIds: [] };
  const parsed = MailMultiSelectionSchema.safeParse(value);
  if (!parsed.success) {
    return {
      highlightedThreadIds: [],
      highlightedThreadsUnavailableReason: "selection-unreadable",
    };
  }
  return {
    highlightedThreadIds: readMailMultiSelection(parsed.data).threadIds,
  };
}

const COMPOSER_TEXT_MAX_CHARS = 20_000;
const COMPOSER_MODES = ["new", "reply", "reply-all", "forward"] as const;
const OPEN_COMPOSER_NOTE =
  "Use this existing composer only when the user refers to it. For a new email or heads-up, open a fresh unsent composer with navigate({ compose: 'new', to, subject, body }). For draft-only requests never stage or send. Never duplicate this draft.";
const UNVERIFIED_COMPOSER_NOTE =
  " Do not stage or send this draft. If asked to send it, ask the user to review it in Mail.";
const STAGE_COMPOSER_NOTE =
  " Only if the user explicitly asks to send this draft, use accountEmail from navigation for every call. ";
const APPROVAL_NOTE =
  " For approval, reply with the action's message alone and stop. If the draft changed, ask the user to review it again.";

// The composer text is the user's own draft, written by the client with a short
// debounce; a closed composer is reported as closed, never as an empty draft.
function summarizeComposer(
  state: Record<string, unknown> | null | undefined,
  accountEmail: string | undefined,
): Record<string, unknown> {
  if (!state || state.open !== true) return { open: false };
  const mode = COMPOSER_MODES.find((candidate) => candidate === state.mode);
  const text =
    typeof state.text === "string"
      ? state.text.slice(0, COMPOSER_TEXT_MAX_CHARS)
      : "";
  const composer = {
    open: true,
    note: OPEN_COMPOSER_NOTE,
    mode: mode ?? null,
    threadId: typeof state.threadId === "string" ? state.threadId : null,
    draftId: typeof state.draftId === "string" ? state.draftId : null,
    messageId: typeof state.messageId === "string" ? state.messageId : null,
    text,
    to: typeof state.to === "string" ? state.to.slice(0, 4000) : null,
    cc: typeof state.cc === "string" ? state.cc.slice(0, 4000) : null,
    bcc: typeof state.bcc === "string" ? state.bcc.slice(0, 4000) : null,
    from: typeof state.from === "string" ? state.from.slice(0, 4000) : null,
    subject:
      typeof state.subject === "string" ? state.subject.slice(0, 1000) : null,
    body: text,
    attachments: summarizeComposerAttachments(state.attachments),
  };
  if (
    !composer.draftId ||
    !accountEmail ||
    composer.from?.toLowerCase() !== accountEmail.toLowerCase() ||
    !mode ||
    (mode !== "new" && !composer.threadId)
  ) {
    composer.note += UNVERIFIED_COMPOSER_NOTE;
  } else if (composer.messageId) {
    composer.note +=
      STAGE_COMPOSER_NOTE +
      "Call send-gmail-draft with composer.draftId and composer.messageId." +
      APPROVAL_NOTE;
  } else if (
    Array.isArray(state.attachments) &&
    state.attachments.length === 0 &&
    (["to", "cc", "bcc", "subject", "text"] as const).every(
      (key) => composer[key] !== null && composer[key] === state[key],
    )
  ) {
    composer.note +=
      STAGE_COMPOSER_NOTE +
      "messageId is null. Call get-gmail-draft({ accountEmail, id: composer.draftId }). Check the saved draftId, threadId when present, To, Cc, Bcc, subject and bodyText against this composer. A blank reply subject inherits the thread’s reply subject. Require an exact match, saved.hasAttachments false and a saved messageId. On mismatch or uncertainty stop and ask for review in Mail. Never overwrite. Otherwise call send-gmail-draft with composer.draftId and saved.messageId." +
      APPROVAL_NOTE;
  } else {
    composer.note += UNVERIFIED_COMPOSER_NOTE;
  }
  return composer;
}

const COMPOSER_ATTACHMENT_LIMIT = 20;

function summarizeComposerAttachments(
  value: unknown,
): Array<{ filename: string; mimeType: string; size: number | null }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .filter((item) => typeof item.filename === "string" && item.filename)
    .slice(0, COMPOSER_ATTACHMENT_LIMIT)
    .map((item) => ({
      filename: (item.filename as string).slice(0, 256),
      mimeType:
        typeof item.mimeType === "string" ? item.mimeType.slice(0, 128) : "",
      size:
        typeof item.size === "number" &&
        Number.isFinite(item.size) &&
        item.size >= 0
          ? item.size
          : null,
    }));
}

const OPEN_THREAD_SNIPPET_CHARS = 500;
const OPEN_THREAD_NOTE =
  "user-selected: the thread open in the pane right now; wins over threads you opened earlier";

interface OpenContact {
  email: string;
  name?: string | undefined;
  threadId?: string | undefined;
}

interface OpenGmailThreadRead {
  thread: Record<string, unknown>;
  contact: OpenContact | null;
}

function toContactMessage(message: {
  id: string;
  from: string;
  fromEmail: string;
  toEmails: string[];
  ccEmails: string[];
  bccEmails?: string[] | undefined;
  labelIds: string[];
}) {
  return {
    id: message.id,
    sender: message.fromEmail
      ? { email: message.fromEmail, name: message.from }
      : null,
    recipients: [
      ...message.toEmails.map((email) => ({ email })),
      ...message.ccEmails.map((email) => ({ email })),
      ...(message.bccEmails ?? []).map((email) => ({ email })),
    ],
    unread: message.labelIds.includes("UNREAD"),
    hasDraft: false,
  };
}

function openContactFromComposer(
  composer: Record<string, unknown> | null | undefined,
): OpenContact | null {
  if (!composer || composer.open !== true || composer.mode !== "new") {
    return null;
  }
  const to = typeof composer.to === "string" ? composer.to : "";
  for (const part of splitRecipientList(to)) {
    const address = normalizeRecipientAddress(part).trim().toLowerCase();
    if (isValidRecipientAddress(address)) return { email: address };
  }
  return null;
}

async function readOpenGmailThread(
  threadId: string,
  activeAccountEmail?: string,
  focusedMessageId?: string,
): Promise<OpenGmailThreadRead> {
  const unavailable = (reason: string): OpenGmailThreadRead => ({
    thread: {
      available: false,
      reason,
      threadId,
      note: OPEN_THREAD_NOTE,
    },
    contact: null,
  });
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return unavailable("not-signed-in");
  try {
    const accountEmail =
      activeAccountEmail ??
      (await readLastUsedMailAccount(ownerEmail)).accountEmail;
    if (!accountEmail) return unavailable("no-account");
    const cached = await readDurableThreadMetadata({
      ownerEmail,
      accountEmail,
      threadIds: [threadId],
    });
    const entry = cached.get(threadId);
    if (!entry || entry.deleted || !entry.thread) {
      return unavailable("not-cached");
    }
    const item = entry.thread.item;
    const messages = entry.thread.messages;
    const isOwn = (email: string) =>
      email.trim().toLowerCase() === accountEmail.trim().toLowerCase();
    const selected =
      selectThreadContact(
        visibleContactMessages(messages, undefined).map(toContactMessage),
        isOwn,
        focusedMessageId,
        messages.map(toContactMessage),
      ) ?? (item.fromEmail ? { email: item.fromEmail, name: item.from } : null);
    const contact =
      selected && !isOwn(selected.email)
        ? {
            email: selected.email.trim().toLowerCase(),
            name: selected.name,
            threadId,
          }
        : null;
    return {
      thread: {
        available: true,
        note: OPEN_THREAD_NOTE,
        accountEmail,
        threadId,
        subject: item.subject,
        from: { name: item.from, email: item.fromEmail },
        date: item.date,
        snippet: item.snippet.slice(0, OPEN_THREAD_SNIPPET_CHARS),
      },
      contact,
    };
  } catch {
    return unavailable("cache-unreadable");
  }
}

interface ViewScreenSplitSummary {
  id: string;
  externalId: string;
  name: string;
  type: string;
  isDisabled: boolean;
  createdAt?: number;
  updatedAt?: number;
}

type ViewScreenSplitLookup =
  | {
      available: true;
      splits: ViewScreenSplitSummary[];
      newestSplit?: ViewScreenSplitSummary;
    }
  | {
      available: false;
      reason: "not-signed-in" | "no-account" | "settings-unreadable";
    };

async function readConfiguredMailSplits(
  activeAccountEmail?: string,
): Promise<ViewScreenSplitLookup> {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) return { available: false, reason: "not-signed-in" };
  try {
    const accountEmail =
      activeAccountEmail ??
      (await readLastUsedMailAccount(ownerEmail)).accountEmail;
    if (!accountEmail) return { available: false, reason: "no-account" };
    const settings = (await readMailSplitSettings(ownerEmail, accountEmail)) as
      | Awaited<ReturnType<typeof readMailSplitSettings>>
      | undefined;
    if (!settings) return { available: false, reason: "settings-unreadable" };
    const byExternalId = new Map(
      settings.splits.map((split) => [split.externalId, split]),
    );
    const ordered = [
      ...settings.order
        .map((externalId) => byExternalId.get(externalId))
        .filter((split): split is NonNullable<typeof split> => Boolean(split)),
      ...settings.splits.filter(
        (split) =>
          split.type !== "inbox" && !settings.order.includes(split.externalId),
      ),
    ];
    const splits: ViewScreenSplitSummary[] = ordered.map((split) => ({
      id: split.id,
      externalId: split.externalId,
      name: split.name,
      type: split.type,
      isDisabled: split.isDisabled,
      ...(split.createdAt !== undefined ? { createdAt: split.createdAt } : {}),
      ...(split.updatedAt !== undefined ? { updatedAt: split.updatedAt } : {}),
    }));
    let newestSplit: ViewScreenSplitSummary | undefined;
    for (const split of splits) {
      if (
        (split.type !== "custom" && split.type !== "reminders") ||
        split.isDisabled ||
        split.createdAt === undefined
      ) {
        continue;
      }
      if (
        !newestSplit ||
        split.createdAt > (newestSplit.createdAt ?? -1) ||
        (split.createdAt === newestSplit.createdAt &&
          (split.updatedAt ?? -1) > (newestSplit.updatedAt ?? -1))
      ) {
        newestSplit = split;
      }
    }
    return {
      available: true,
      splits,
      ...(newestSplit ? { newestSplit } : {}),
    };
  } catch (error) {
    console.warn("[mail] view-screen split lookup failed", error);
    return { available: false, reason: "settings-unreadable" };
  }
}

function summarizeNavigation(
  navigation: Record<string, unknown>,
  activeAccountEmail?: string | undefined,
): Record<string, unknown> {
  const summary: Record<string, unknown> = {};
  if (
    navigation.experienceProfile === "reference" ||
    navigation.experienceProfile === "agent-native"
  ) {
    summary.experienceProfile = navigation.experienceProfile;
  }
  const view = routeValue(navigation.view);
  const path = routeValue(navigation.path);
  if (view) summary.view = view;
  if (path) summary.path = path;
  if (
    typeof navigation.customViewId === "string" &&
    navigation.customViewId.length === 36
  )
    summary.customViewId = navigation.customViewId;
  if (
    navigation.destination === "mail" ||
    navigation.destination === "calendar" ||
    navigation.destination === "settings"
  ) {
    summary.destination = navigation.destination;
  }
  if (isInboxSplitId(navigation.splitId)) {
    summary.splitId = navigation.splitId;
  }
  if (
    typeof navigation.folder === "string" &&
    navigation.folder.length <= 210
  ) {
    summary.folder = navigation.folder;
  }
  if (
    navigation.filters === "unread" ||
    navigation.filters === "important" ||
    navigation.filters === "starred" ||
    navigation.filters === "noreply"
  ) {
    summary.filters = navigation.filters;
  }
  if (
    typeof navigation.accountEmail === "string" &&
    navigation.accountEmail.length <= 320
  ) {
    summary.accountEmail = navigation.accountEmail;
  } else if (
    typeof activeAccountEmail === "string" &&
    activeAccountEmail.length <= 320
  ) {
    summary.accountEmail = activeAccountEmail;
  }
  if (
    typeof navigation.draftId === "string" &&
    navigation.draftId.length <= 256
  ) {
    summary.draftId = navigation.draftId;
  }
  if (
    typeof navigation.threadId === "string" &&
    navigation.threadId.length <= 256
  ) {
    summary.threadId = navigation.threadId;
  }
  if (
    typeof navigation.selectedThreadId === "string" &&
    navigation.selectedThreadId.length <= 256
  ) {
    summary.selectedThreadId = navigation.selectedThreadId;
  }
  if (
    navigation.panel === "contact" ||
    navigation.panel === "settings" ||
    navigation.panel === "calendar"
  ) {
    summary.panel = navigation.panel;
  }
  if (typeof navigation.askAi === "boolean") summary.askAi = navigation.askAi;
  if (typeof navigation.searchOpen === "boolean") {
    summary.searchOpen = navigation.searchOpen;
  }
  if (typeof navigation.priority === "boolean") {
    summary.priority = navigation.priority;
  }
  if (typeof navigation.sample === "boolean") {
    summary.sample = navigation.sample;
  }
  if (navigation.calendarView === "day" || navigation.calendarView === "week") {
    summary.calendarView = navigation.calendarView;
  }
  if (
    typeof navigation.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(navigation.date)
  ) {
    summary.date = navigation.date;
  }
  const selectedEvent = navigation.selectedEvent;
  if (
    navigation.destination === "calendar" &&
    navigation.calendarView === "week" &&
    selectedEvent !== null &&
    typeof selectedEvent === "object" &&
    !Array.isArray(selectedEvent)
  ) {
    const event = selectedEvent as Record<string, unknown>;
    if (
      typeof event.eventId === "string" &&
      event.eventId.length <= 256 &&
      Number.isSafeInteger(event.occurrenceIndex) &&
      typeof event.occurrenceIndex === "number" &&
      event.occurrenceIndex >= 0
    ) {
      summary.selectedEvent = {
        eventId: event.eventId,
        occurrenceIndex: event.occurrenceIndex,
      };
    }
  }
  return summary;
}

function routeValue(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 1024) return undefined;
  const route = value.split(/[?#]/, 1)[0];
  return route || undefined;
}

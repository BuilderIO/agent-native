import { openSettingsPage } from "@agent-native/core/client/use-settings-shortcut";

import { hasThreadReminder } from "../../../../shared/inbox-threads.js";
import { SAMPLE_MAIL_ACCOUNT } from "../../../../shared/sample-mail.js";
import type { ComposeDraftCommand } from "../../compose/compose-field-shortcut";
import type { ComposeRecipientCommand } from "../../compose/compose-recipient-bridge";
import { toggleBaselineGrid } from "../developer-tools";
import {
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "../inbox-keyboard";
import type { InboxThreadItem } from "../types";
import { retainClosedModalHistoryEntry } from "../use-modal-history-entry";
import { calendarEventPaletteActions } from "./calendar-event-commands";
import {
  removeDomainRecipientsId,
  type MailCommandEligibilityContext,
} from "./command-registry";

export type PaletteRegistryDeps = {
  /** True while the calendar event editor is open; adds its rows' actions. */
  calendarEventEditorOpen?: boolean;
  /** Drives the open composer; absent when no composer is open. */
  composeDraft?: {
    focusField: (field: "to" | "cc" | "bcc" | "from" | "subject") => void;
    removeRecipients: (command: ComposeRecipientCommand) => void;
    runCommand?: (command: ComposeDraftCommand) => void;
    domains: readonly string[];
  } | null;
  /** Opens the pop-out composer carrying the open thread in this mode. */
  popOutDraft?: ((mode: "reply" | "reply-all" | "forward") => void) | null;
  /** Pops the open draft out into its own window and opens search. */
  popOutDraftAndSearch?: (() => void) | null;
  popInDraft?: (() => void) | null;
  /** Expands or collapses the focused message header, message, or all. */
  expandThread?: ((command: "header" | "current" | "all") => void) | null;
  close: () => void;
  goToInbox: () => void;
  goToFolder: (folder: string) => void;
  addKnowledge?: (kind: "file" | "link" | "text") => void;
  /** Opens the Other split. Absent when the account has no Other split. */
  goToOther?: (() => void) | null;
  /** Moves to the next split. Absent unless the account has more than one. */
  nextSplit?: (() => void) | null;
  openSelfNote: (() => void) | null;
  openGetMeToZero: (() => void) | null;
  openAdvancedSearch?: (() => void) | undefined;
  /** Opens the Triage > Bulk Actions dialog (the 7-day cleanup history). */
  openBulkActions?: (() => void) | null;
  addAccount: () => void;
  switchAccounts: () => void;
  openAccountSettings: () => void;
  openSettings?: (page?: string) => void;
  /** Starts the confirmed sign-out flow. Absent where no session can end. */
  signOut?: (() => void) | null;
  openAskAi: () => void;
  /** Opens the create-event composer; absent while the calendar cannot be written. */
  createEvent?: (() => void) | null;
  /**
   * Opens the create-event composer prefilled from the open draft's subject and
   * body. Absent when the draft cannot be read.
   */
  createEventFromDraft?: (() => void) | null;
  copyCurrentLocation?: (() => void) | undefined;
  /**
   * Handlers for the open conversation's own commands. Each is absent when the
   * conversation cannot serve it (no loaded message, no writable account), so
   * the registry bridge lists only rows that run.
   */
  threadCommands?: {
    copyMessageToDraft?: (() => void) | null;
    copyAttachments?: (() => void) | null;
    copyPrivateLink?: (() => void) | null;
    /** Opens the share dialog for the open conversation. */
    shareConversation?: (() => void) | null;
    /** Creates (or reuses) the conversation's share link and copies it. */
    copySharedLink?: (() => void) | null;
    /** Stops sharing a conversation the user shared. */
    stopSharing?: (() => void) | null;
    moveToImportant?: (() => void) | null;
    moveToOther?: (() => void) | null;
    reportPhishing?: (() => void) | null;
    saveAsPdf?: (() => void) | null;
  } | null;
  /** Reloads the app so the browser fetches the newest served build. */
  checkForUpdates?: (() => void) | null;
  /** Re-reads the provider calendar events for every mounted window. */
  forceCalendarSync?: (() => void) | null;
  createSnippet?: ((source: "blank" | "draft" | "message") => void) | null;
  /**
   * Opens the compose snippet picker, which inserts the chosen snippet into the
   * open draft. Absent when the draft is not editable.
   */
  useSnippet?: (() => void) | null;
  discardDraft?: (() => void) | null;
  /** Deletes the selected snippet in the Snippets view. */
  discardSnippet?: (() => void) | null;
  setTheme: (theme: "light" | "dark") => void;
  setCalendar: (view: "day" | "week" | null) => void;
  toggleStarred: () => void;
  toggleUnread: () => void;
  toggleImportant: () => void;
  toggleNoReply: () => void;
  /**
   * Opens the Filter Conversations chooser: the four list filters in this palette, without closing
   * it.
   */
  openFilterChooser: () => void;
  toggleQuickTips?: () => void;
  toggleDemoMode?: () => void;
  toggleBacktickEscape?: () => void;
  toggleSendAndDone?: () => void;
  toggleRsvpAndDone?: () => void;
  toggleConvertHyphen?: () => void;
  toggleSenderFullNames?: () => void;
  toggleCalendarWeekends?: () => void;
  toggleDeclinedEvents?: () => void;
  /** Opens a docs page in a new tab. */
  openHelpDestination?: (destination: "learn" | "center" | "guides") => void;
  openTutorial?: () => void;
  openFeedback?: () => void;
  openContactUs?: () => void;
  /** Focuses the calendar sidebar's Meet With attendee input. */
  focusMeetWith?: () => void;
  openRecurringAvailability?: () => void;
  /**
   * Unsubscribe and block rows for the focused message. Each handler asks for
   * its own confirmation. Absent when the account cannot be written.
   */
  senderControls?: {
    unsubscribe: () => void;
    unsubscribeMarkDoneAll?: (() => void) | null;
    unsubscribeTrashAll?: (() => void) | null;
    blockSender: (() => void) | null;
    blockDomain: (() => void) | null;
  } | null;
  listItems: readonly InboxThreadItem[] | null;
  /** The list-completeness predicate shared with the keyboard selection commands; false hides both Select All commands. */
  inboxComplete: boolean;
  selection: InboxRowSelection;
  setSelection: (next: InboxRowSelection) => void;
  /** The row the list currently highlights, i.e. the "here" of Select All From Here. */
  highlightedThreadId?: string | null;
  removeReminder?: (() => void) | null;
  thread: {
    /** Reply to the focused message's sender. */
    reply: () => void;
    /**
     * Reply to everyone on the focused message. Absent when the app cannot
     * answer all recipients; the registry's Reply All action then falls back to
     * the plain reply, which is the behaviour its own spec pins. Read that
     * fallback as a limit, not a guarantee: a surface with no reply-all handler
     * gets a Reply All row that answers the sender only. The palette always
     * supplies this dep, and its own Reply All row runs the reply-all composer.
     */
    replyAll?: (() => void) | null;
    forward: (() => void) | null;
    toggleRead: () => void;
    /** Clear the focused thread's reminder and return it to the inbox. */
    removeReminder?: (() => void) | null;
    removeAllLabels?: (() => void) | null;
  } | null;
};

export function resolveSelfNoteRecipientEmail(
  accountEmail: string | null | undefined,
  sampleMode: boolean,
): string | null {
  const email = accountEmail?.trim();
  if (email) return email;
  return sampleMode ? SAMPLE_MAIL_ACCOUNT : null;
}

// Commands the palette already renders as hand-built rows; the registry
// bridge skips them so a query never shows the same action twice.
export const PALETTE_HAND_BUILT_COMMAND_IDS: ReadonlySet<string> = new Set([
  "mail.view-raw-data",
  "mail.compose",
  "compose.pop-out",
  "mail.search",
  "mail.keyboard-shortcuts",
  "assistant.ask",
  "mail.go-to-drafts",
  "mail.reply",
  // Reply All and Forward are hand-built rows on the open conversation, so the
  // registry bridge skips them even though their registry rows are available.
  "mail.reply-all",
  "mail.forward",
  "mail.mark-done",
  // Mark Read is a hand-built row on the conversation too; it is also in the
  // registry action map for the open thread, so the bridge must skip it here.
  "mail.mark-read",
  "mail.remind-me",
  "mail.label",
  "mail.star",
  "mail.print",
  // The palette's conversation rows already copy the subject, the focused
  // message and its recipients; the registry bridge must not list them twice.
  "mail.copy-subject",
  "mail.copy-message-contents",
  "mail.copy-recipients",
  // The RSVP rows are hand-built on the open conversation, where the invite is
  // known; the bridge has no invite context.
  "mail.rsvp-yes",
  "mail.rsvp-maybe",
  "mail.rsvp-no",
]);

const SETTINGS_COMMAND_IDS = [
  "settings.signatures",
  "settings.calendar",
  "settings.scheduling",
  "settings.notifications",
  "settings.blocked-senders",
  "settings.reminders",
  "settings.theme",
  "settings.auto-archive",
  "settings.hide-empty-splits",
  "settings.split-inbox",
  "settings.split-inbox-library",
  "settings.personalization",
  "settings.custom-agent-builder",
  "settings.auto-bcc",
  "settings.emoji",
  "settings.instant-intro",
  "settings.out-of-office",
  "settings.auto-advance",
  "settings.downloads",
  "settings.images",
  "settings.auto-drafts",
] as const;

const SETTINGS_COMMAND_PAGES: Partial<
  Record<(typeof SETTINGS_COMMAND_IDS)[number], string>
> = {
  "settings.signatures": "mail-settings-writing",
  "settings.emoji": "mail-settings-writing",
  "settings.calendar": "mail-settings-calendar",
  "settings.scheduling": "mail-settings-calendar",
  "settings.blocked-senders": "mail-settings-workflow",
  "settings.auto-bcc": "mail-settings-workflow",
  "settings.instant-intro": "mail-settings-workflow",
  "settings.out-of-office": "mail-settings-workflow",
  "settings.auto-advance": "mail-settings-workflow",
  "settings.downloads": "mail-settings-workflow",
  "settings.images": "mail-settings-workflow",
  "settings.split-inbox": "mail-settings-split-inbox",
  "settings.split-inbox-library": "mail-settings-split-inbox-library",
  "settings.notifications": "notifications",
  "settings.reminders": "mail-settings-reminders",
  "settings.theme": "app",
  "settings.auto-archive": "mail-settings-auto-archive",
  "settings.hide-empty-splits": "mail-settings-triage",
  "settings.personalization": "personalization",
  "settings.custom-agent-builder": "mail-settings-agent-builder",
  "settings.auto-drafts": "mail-settings-writing-assistant",
};

export function createPaletteRegistryActions(
  deps: PaletteRegistryDeps,
): Record<string, () => void> {
  const run = (action: () => void) => () => {
    deps.close();
    action();
  };
  const addKnowledge = deps.addKnowledge;
  const actions: Record<string, () => void> = {
    "knowledge.open": run(() => deps.goToFolder("knowledge-base")),
    ...(addKnowledge
      ? {
          "knowledge.add-file": run(() => addKnowledge("file")),
          "knowledge.add-link": run(() => addKnowledge("link")),
          "knowledge.add-text": run(() => addKnowledge("text")),
        }
      : {}),
    "mail.go-to-inbox": run(deps.goToInbox),
    "mail.go-to-sent": run(() => deps.goToFolder("sent")),
    "mail.go-to-starred": run(() => deps.goToFolder("starred")),
    "mail.go-to-all-mail": run(() => deps.goToFolder("all")),
    "mail.go-to-done": run(() => deps.goToFolder("done")),
    "mail.go-to-reminders": run(() => deps.goToFolder("reminders")),
    "mail.go-to-muted": run(() => deps.goToFolder("muted")),
    "mail.go-to-scheduled": run(() => deps.goToFolder("scheduled")),
    "mail.go-to-spam": run(() => deps.goToFolder("spam")),
    "mail.go-to-trash": run(() => deps.goToFolder("trash")),
    ...(deps.goToOther ? { "mail.go-to-other": run(deps.goToOther) } : {}),
    ...(deps.nextSplit ? { "mail.next-split": run(deps.nextSplit) } : {}),
    "assistant.new-conversation": run(deps.openAskAi),
    "assistant.write-with-ai": run(deps.openAskAi),
    "mail.developer-baseline-grid": run(toggleBaselineGrid),
    "accounts.add": run(deps.addAccount),
    // Opens the nested Accounts palette mode, so the palette stays open.
    "accounts.switch": deps.switchAccounts,
    "settings.account": run(deps.openAccountSettings),
    ...(deps.signOut ? { "account.sign-out": run(deps.signOut) } : {}),
    "theme.set-dark": run(() => deps.setTheme("dark")),
    "theme.set-light": run(() => deps.setTheme("light")),
    "calendar.open-day": run(() => deps.setCalendar("day")),
    ...(deps.createEvent
      ? { "events.create-empty": run(deps.createEvent) }
      : {}),
    ...(deps.createEventFromDraft
      ? { "events.create-from-draft": run(deps.createEventFromDraft) }
      : {}),
    ...(deps.checkForUpdates
      ? { "settings.check-updates": run(deps.checkForUpdates) }
      : {}),
    ...(deps.forceCalendarSync
      ? { "calendar.force-sync": run(deps.forceCalendarSync) }
      : {}),
    ...(deps.createSnippet
      ? {
          "snippets.create": run(() => deps.createSnippet!("blank")),
          "snippets.create-from-draft": run(() => deps.createSnippet!("draft")),
          "snippets.create-from-message": run(() =>
            deps.createSnippet!("message"),
          ),
        }
      : {}),
    ...(deps.discardDraft ? { "drafts.discard": run(deps.discardDraft) } : {}),
    ...(deps.discardSnippet
      ? { "snippets.discard": run(deps.discardSnippet) }
      : {}),
    ...(deps.useSnippet
      ? {
          "snippets.use": run(deps.useSnippet),
          "snippets.use-inline": run(deps.useSnippet),
        }
      : {}),
    "calendar.open-week": run(() => deps.setCalendar("week")),
    "calendar.close": run(() => deps.setCalendar(null)),
    "mail.filter-unread": run(deps.toggleUnread),
    "mail.filter-starred": run(deps.toggleStarred),
    "mail.filter-important": run(deps.toggleImportant),
    "mail.filter-no-reply": run(deps.toggleNoReply),
    // The chooser stays open: it puts Unread / Starred / Important / No reply in
    // front of the reader inside the same palette.
    "mail.filter-conversations": deps.openFilterChooser,
  };
  if (deps.expandThread) {
    const expand = deps.expandThread;
    actions["mail.toggle-message-header"] = run(() => expand("header"));
    actions["mail.toggle-current-message"] = run(() => expand("current"));
    actions["mail.toggle-all-messages"] = run(() => expand("all"));
  }
  if (deps.calendarEventEditorOpen)
    Object.assign(actions, calendarEventPaletteActions(run));
  if (deps.composeDraft) {
    const draft = deps.composeDraft;
    actions["compose.change-to"] = run(() => draft.focusField("to"));
    actions["compose.change-cc"] = run(() => draft.focusField("cc"));
    actions["compose.change-bcc"] = run(() => draft.focusField("bcc"));
    actions["compose.change-from"] = run(() => draft.focusField("from"));
    actions["compose.change-subject"] = run(() => draft.focusField("subject"));
    actions["compose.remove-external-recipients"] = run(() =>
      draft.removeRecipients({ kind: "external" }),
    );
    actions["compose.remove-internal-recipients"] = run(() =>
      draft.removeRecipients({ kind: "internal" }),
    );
    const runDraft = draft.runCommand;
    if (runDraft) {
      actions["compose.send-later"] = run(() => runDraft("send-later"));
      actions["compose.insert-image"] = run(() => runDraft("insert-image"));
      actions["compose.send-and-mark-done"] = run(() =>
        runDraft("send-and-mark-done"),
      );
    }
    for (const domain of draft.domains)
      actions[removeDomainRecipientsId(domain)] = run(() =>
        draft.removeRecipients({ kind: "domain", domain }),
      );
  }
  if (deps.popOutDraft) {
    const popOut = deps.popOutDraft;
    actions["compose.pop-out-draft"] = run(() => popOut("reply-all"));
    actions["compose.reply-pop-out-draft"] = run(() => popOut("reply"));
    actions["compose.forward-pop-out-draft"] = run(() => popOut("forward"));
  }
  if (deps.popOutDraftAndSearch)
    actions["compose.pop-out-and-search"] = run(deps.popOutDraftAndSearch);
  if (deps.popInDraft) actions["compose.pop-in"] = run(deps.popInDraft);
  if (deps.copyCurrentLocation)
    actions["mail.copy-current-location"] = run(deps.copyCurrentLocation);
  if (deps.toggleCalendarWeekends)
    actions["calendar.toggle-weekends"] = run(deps.toggleCalendarWeekends);
  const openHelp = deps.openHelpDestination;
  if (openHelp) {
    actions["help.learn"] = run(() => openHelp("learn"));
    actions["help.center"] = run(() => openHelp("center"));
    actions["help.guides"] = run(() => openHelp("guides"));
  }
  if (deps.openTutorial)
    actions["help.start-tutorial"] = run(deps.openTutorial);
  if (deps.openFeedback) actions["help.feedback"] = run(deps.openFeedback);
  const openContactUs = deps.openContactUs ?? deps.openFeedback;
  if (openContactUs) actions["help.contact"] = run(openContactUs);
  if (deps.focusMeetWith)
    actions["calendar.meet-with"] = run(deps.focusMeetWith);
  if (deps.openRecurringAvailability)
    actions["calendar.recurring-availability"] = run(
      deps.openRecurringAvailability,
    );
  if (deps.toggleDeclinedEvents)
    actions["events.show-declined"] = run(deps.toggleDeclinedEvents);
  if (deps.toggleDemoMode)
    actions["settings.toggle-demo-mode"] = run(deps.toggleDemoMode);
  if (deps.toggleQuickTips)
    actions["settings.toggle-quick-tips"] = run(deps.toggleQuickTips);
  if (deps.toggleBacktickEscape)
    actions["settings.toggle-backtick-escape"] = run(deps.toggleBacktickEscape);
  if (deps.toggleSendAndDone)
    actions["settings.toggle-send-and-done"] = run(deps.toggleSendAndDone);
  if (deps.toggleRsvpAndDone)
    actions["settings.toggle-rsvp-and-done"] = run(deps.toggleRsvpAndDone);
  if (deps.toggleConvertHyphen)
    actions["settings.toggle-convert-hyphen"] = run(deps.toggleConvertHyphen);
  if (deps.toggleSenderFullNames)
    actions["settings.toggle-sender-full-names"] = run(
      deps.toggleSenderFullNames,
    );
  const openSettings = deps.openSettings ?? openSettingsPage;
  const runSettings = (action: () => void) => () => {
    retainClosedModalHistoryEntry();
    deps.close();
    action();
  };
  for (const id of SETTINGS_COMMAND_IDS)
    actions[id] = runSettings(() => {
      console.warn(
        "[f50dbg] settings-action",
        id,
        SETTINGS_COMMAND_PAGES[id],
        Boolean(deps.openSettings),
      );
      openSettings(SETTINGS_COMMAND_PAGES[id]);
    });
  if (deps.openSelfNote) actions["mail.note-to-self"] = run(deps.openSelfNote);
  if (deps.openGetMeToZero)
    actions["mail.get-me-to-zero"] = run(deps.openGetMeToZero);
  if (deps.openAdvancedSearch)
    actions["mail.advanced-search"] = run(deps.openAdvancedSearch);
  if (deps.openBulkActions)
    actions["settings.bulk-actions"] = run(deps.openBulkActions);
  if (deps.thread) {
    // Reply All must reach the reply-all composer; the plain reply stays on the
    // palette's own hand-built row. The `?? deps.thread.reply` below is the
    // last resort for a surface that has no reply-all handler at all, and it is
    // pinned by an existing case in palette-registry-actions.spec.ts, so it is
    // kept rather than quietly dropped.
    actions["mail.reply-all"] = run(deps.thread.replyAll ?? deps.thread.reply);
    actions["mail.mark-read"] = run(deps.thread.toggleRead);
    if (deps.thread.forward) actions["mail.forward"] = run(deps.thread.forward);
    if (deps.thread.removeAllLabels)
      actions["mail.remove-all-labels"] = run(deps.thread.removeAllLabels);
  }
  const removeReminder = deps.removeReminder ?? deps.thread?.removeReminder;
  if (removeReminder) actions["mail.remove-reminder"] = run(removeReminder);
  const threadCommands = deps.threadCommands;
  if (threadCommands) {
    if (threadCommands.moveToImportant)
      actions["mail.move-to-important"] = threadCommands.moveToImportant;
    if (threadCommands.moveToOther)
      actions["mail.move-to-other"] = threadCommands.moveToOther;
    const commandHandlers: Record<string, (() => void) | null | undefined> = {
      "mail.copy-message-to-draft": threadCommands.copyMessageToDraft,
      "mail.copy-attachments": threadCommands.copyAttachments,
      "mail.copy-private-link": threadCommands.copyPrivateLink,
      "mail.share-conversation": threadCommands.shareConversation,
      "mail.copy-shared-link": threadCommands.copySharedLink,
      "mail.stop-sharing": threadCommands.stopSharing,
      "mail.report-phishing": threadCommands.reportPhishing,
      "mail.save-as-pdf": threadCommands.saveAsPdf,
    };
    for (const [id, handler] of Object.entries(commandHandlers))
      if (handler) actions[id] = run(handler);
  }
  if (deps.senderControls) {
    const controls = deps.senderControls;
    actions["mail.unsubscribe"] = run(controls.unsubscribe);
    if (controls.unsubscribeMarkDoneAll)
      actions["mail.unsubscribe-mark-done-all"] = run(
        controls.unsubscribeMarkDoneAll,
      );
    if (controls.unsubscribeTrashAll)
      actions["mail.unsubscribe-trash-all"] = run(controls.unsubscribeTrashAll);
    if (controls.blockSender)
      actions["mail.block-sender"] = run(controls.blockSender);
    if (controls.blockDomain)
      actions["mail.block-domain"] = run(controls.blockDomain);
  }
  const items = deps.listItems;
  if (items && items.length > 0 && deps.inboxComplete) {
    actions["mail.select-all"] = run(() =>
      deps.setSelection(
        reduceInboxRowSelection(deps.selection, {
          type: "select-all",
          threadId: items[0]!.threadId,
          orderedThreadIds: items.map((item) => item.threadId),
        }),
      ),
    );
    const selectFromAnchor =
      deps.highlightedThreadId ??
      deps.selection.focusThreadId ??
      items[0]!.threadId;
    actions["mail.select-all-from-here"] = run(() =>
      deps.setSelection(
        reduceInboxRowSelection(deps.selection, {
          type: "select-from",
          threadId: selectFromAnchor,
          orderedThreadIds: items.map((item) => item.threadId),
        }),
      ),
    );
  }
  return actions;
}

export function createPaletteRegistryContext(input: {
  synthetic: boolean;
  composeOpen: boolean;
  threadOpen: boolean;
  selectedThread: InboxThreadItem | null;
  selectedThreads?: readonly InboxThreadItem[];
  dark: boolean;
  calendarOpen: boolean;
  calendarWeek: boolean;
  assistantAvailable: boolean;
  canWrite: boolean;
  draftEmpty?: boolean;
  selectedDraftCount?: number;
  /** The open draft lives in its own pop-out window. */
  draftPoppedOut?: boolean;
  draftRecipients?: {
    hasExternal: boolean;
    hasInternal: boolean;
    domains: readonly string[];
  };
  calendarEventEditor?: "create" | "edit" | null;
  /** The Snippets view is showing at least one snippet to discard. */
  snippetsView?: boolean;
  filterUnreadAvailable?: boolean;
  filterStarredAvailable?: boolean;
  filterImportantAvailable?: boolean;
  filterNoReplyAvailable?: boolean;
  quickTipsEnabled?: boolean;
  demoModeEnabled?: boolean;
  backtickAsEscapeEnabled?: boolean;
  sendAndDoneEnabled?: boolean;
  rsvpAndDoneEnabled?: boolean;
  convertHyphenToBulletsEnabled?: boolean;
  senderFullNamesEnabled?: boolean;
  calendarWeekendsVisible?: boolean;
  declinedEventsVisible?: boolean;
  /** Facts about the open conversation the thread commands read. */
  threadFacts?: {
    hasSubject: boolean;
    focusedMessageHasAttachments: boolean;
    /** Set only when the account splits its inbox and the thread is in it. */
    importance?: { important: boolean; other: boolean } | undefined;
    phishingReportingAvailable: boolean;
  } | null;
  /**
   * Link sharing for the open conversation. Absent when the conversation cannot
   * be shared (sample data, read-only account), which hides the share rows.
   */
  sharing?: { sharedByCurrentUser: boolean } | null;
  /** The focused message's sender and unsubscribe header, when one is open. */
  sender?: {
    email: string;
    listUnsubscribe?: string | undefined;
  } | null;
}): Partial<MailCommandEligibilityContext> {
  const thread = input.selectedThread;
  const actionThreads =
    !input.threadOpen && (input.selectedThreads?.length ?? 0) > 1
      ? input.selectedThreads!
      : thread
        ? [thread]
        : (input.selectedThreads ?? []);
  return {
    syntheticData: input.synthetic,
    draftOpen: input.composeOpen,
    draftEmpty: input.draftEmpty ?? true,
    selectedDraftCount: input.composeOpen ? 0 : (input.selectedDraftCount ?? 0),
    draftPoppedOut: input.composeOpen && input.draftPoppedOut === true,
    calendarEventEditor: input.calendarEventEditor ?? null,
    snippetsView: input.snippetsView === true,
    ...(input.composeOpen && input.draftRecipients
      ? {
          draftHasExternalRecipients: input.draftRecipients.hasExternal,
          draftHasInternalRecipients: input.draftRecipients.hasInternal,
          draftRecipientDomains: input.draftRecipients.domains,
        }
      : {}),
    selectedThreadCount: actionThreads.length,
    selectedMessageCount: input.threadOpen ? actionThreads.length : 0,
    focusedMessage: Boolean(thread && input.threadOpen),
    ...(thread ? { selectedThreadsAllUnread: thread.isUnread } : {}),
    selectedThreadsExactSelection: Boolean(thread),
    ...(actionThreads.length > 0
      ? {
          selectedThreadReminderCount:
            actionThreads.filter(hasThreadReminder).length,
        }
      : {}),
    ...senderContext(input.sender, thread !== null),
    ...(thread && input.threadFacts
      ? {
          selectedThreadIsSnippet: false,
          focusedMessageIsSnippet: false,
          selectedThreadHasSubject: input.threadFacts.hasSubject,
          focusedMessageHasAttachments:
            input.threadFacts.focusedMessageHasAttachments,
          phishingReportingAvailable:
            input.threadFacts.phishingReportingAvailable,
          ...(input.threadFacts.importance
            ? {
                unifiedInbox: false,
                selectedThreadIsImportant:
                  input.threadFacts.importance.important,
                selectedThreadIsOther: input.threadFacts.importance.other,
              }
            : {}),
        }
      : {}),
    threadListView: !input.threadOpen && !input.calendarOpen,
    filteringAvailable:
      input.filterUnreadAvailable === true ||
      input.filterImportantAvailable === true ||
      input.filterStarredAvailable === true ||
      input.filterNoReplyAvailable === true,
    filterUnreadAvailable: input.filterUnreadAvailable === true,
    filterStarredAvailable: input.filterStarredAvailable === true,
    filterImportantAvailable: input.filterImportantAvailable === true,
    filterNoReplyAvailable: input.filterNoReplyAvailable === true,
    ...(input.demoModeEnabled !== undefined
      ? { demoModeEnabled: input.demoModeEnabled }
      : {}),
    ...(input.quickTipsEnabled !== undefined
      ? { quickTipsEnabled: input.quickTipsEnabled }
      : {}),
    ...(input.backtickAsEscapeEnabled !== undefined
      ? { backtickAsEscapeEnabled: input.backtickAsEscapeEnabled }
      : {}),
    ...(input.sendAndDoneEnabled !== undefined
      ? { sendAndDoneEnabled: input.sendAndDoneEnabled }
      : {}),
    ...(input.rsvpAndDoneEnabled !== undefined
      ? { rsvpAndDoneEnabled: input.rsvpAndDoneEnabled }
      : {}),
    ...(input.convertHyphenToBulletsEnabled !== undefined
      ? { convertHyphenToBulletsEnabled: input.convertHyphenToBulletsEnabled }
      : {}),
    ...(input.senderFullNamesEnabled !== undefined
      ? { senderFullNamesEnabled: input.senderFullNamesEnabled }
      : {}),
    ...(input.calendarWeekendsVisible !== undefined
      ? { calendarWeekendsVisible: input.calendarWeekendsVisible }
      : {}),
    ...(input.declinedEventsVisible !== undefined
      ? { declinedEventsVisible: input.declinedEventsVisible }
      : {}),
    theme: input.dark ? "dark" : "light",
    calendarWeekView: input.calendarOpen && input.calendarWeek,
    sharedThread:
      thread && input.sharing
        ? input.sharing.sharedByCurrentUser
          ? "shared-by-current-user"
          : "unshared"
        : "none",
    capabilities: [
      ...(thread && input.sharing ? ["shared-conversations"] : []),
      "calendar",
      "availability",
      "snippets",
      "personalization",
      "agent-builder",
      "theme.dark",
      "theme.light",
      ...(input.assistantAvailable ? ["assistant", "assistant-compose"] : []),
      ...(input.threadOpen ? ["print"] : []),
    ],
    // Account management (switch/add accounts, account settings, sign out) is
    // not a Gmail write capability: a read-only grant, a reconnecting account
    // or a disconnected workspace must still reach these commands. The
    // demo-account guard stays on the command definitions themselves.
    permissions: [
      "mail.read",
      ...(input.canWrite
        ? ["mail.write", "draft.write", "calendar.write-own"]
        : []),
      ...(thread && input.sharing ? ["thread.share"] : []),
      "account.manage",
    ],
  };
}

// Domains shared by many unrelated senders. Blocking one would trash mail from
// everyone on it, so only the Block Sender row is offered for them.
const SHARED_MAILBOX_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "aol.com",
]);

export function senderDomainOf(email: string) {
  const at = email.lastIndexOf("@");
  return at > 0
    ? email
        .slice(at + 1)
        .trim()
        .toLowerCase()
    : "";
}

export function senderDomainCanBeBlocked(domain: string) {
  return domain.includes(".") && !SHARED_MAILBOX_DOMAINS.has(domain);
}

function senderContext(
  sender:
    | { email: string; listUnsubscribe?: string | undefined }
    | null
    | undefined,
  hasThread: boolean,
): Partial<MailCommandEligibilityContext> {
  if (!hasThread || !sender?.email.trim()) return {};
  const domain = senderDomainOf(sender.email);
  return {
    selectedSenderEmail: sender.email.trim(),
    selectedSenderDomain: domain,
    selectedSenderDomainCanBeBlocked: senderDomainCanBeBlocked(domain),
    unsubscribeAvailable: Boolean(sender.listUnsubscribe?.trim()),
  };
}

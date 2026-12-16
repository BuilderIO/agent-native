/**
 * The inbox, labels, drafts and thread reads are live provider scans: each one
 * lists a page and then batches one `threads.get` (or `labels.list`, `sendAs`)
 * per row. The shared sync layer invalidates every `["action"]` query on any
 * change event, so an unrelated settings write, a theme change, a navigation or
 * another app's data event each cost a full provider scan in every open tab —
 * the amplifier the Gmail call-volume P0 tracked across Lambdas.
 *
 * This predicate narrows only these provider reads, and only to the changes that
 * can actually change the mailbox: a mailbox write action, or one of this app's
 * own settings writes. Every other query keeps the shared layer's behaviour
 * untouched, because a query that is not a provider read is never narrowed here.
 * The poll/fallback and the push watch still refresh the reads, so a change this
 * list does not name is bounded staleness, never a lost write.
 */

const GMAIL_READ_ACTIONS = new Set([
  "list-inbox-threads",
  "list-inbox-previews",
  "sync-mail-cache",
  "list-gmail-labels",
  "list-gmail-drafts",
  "get-gmail-thread",
  "get-gmail-draft",
  "get-gmail-attachment",
  "get-gmail-forward-attachments",
  "get-selected-gmail-thread-metadata",
  "get-mail-split-config",
  "get-mail-identity-aliases",
  "get-contact-profile",
  "get-contact-recent-threads",
  "prefetch-mail-thread",
  "list-scheduled-gmail-sends",
  "list-calendar-events",
  "get-calendar-invite-response",
  "find-meet-with-times",
  "get-mail-connection-state",
  "get-mail-vacation-settings",
]);

/** Actions that write Gmail data or the mailbox labels a read depends on. Kept
 *  explicit so a new read-only action cannot slip in and a new mailbox write
 *  must be added here. */
export const MAILBOX_WRITE_ACTIONS = new Set([
  "manage-gmail-thread",
  "match-and-act",
  "confirm-mail-chat-change",
  "decide-mail-pending-change",
  "undo-bulk-action",
  "create-gmail-label",
  "delete-gmail-label",
  "manage-gmail-draft",
  "discard-pending-mail-draft",
  "send-gmail-message",
  "send-gmail-draft",
  "enqueue-gmail-outbox",
  "flush-gmail-outbox",
  "manage-auto-archive-rule",
  "run-auto-archive-rule",
  "undo-auto-archive",
  "set-reminder-label-identity",
  "update-mail-split-config",
  "add-mail-split",
  "remove-mail-split",
  "update-sample-split-preferences",
  "complete-mail-split-onboarding",
  "update-sample-triage",
  "set-sample-importance",
  "schedule-gmail-send",
  "cancel-scheduled-gmail-send",
  "flush-scheduled-gmail-sends",
  "block-gmail-sender",
  "unblock-gmail-sender",
  "unsubscribe-gmail-sender",
  "manage-calendar-event",
  "manage-demo-mode",
  "respond-to-calendar-invite",
  "update-calendar-meet-with",
  "update-mail-vacation-settings",
  "update-mail-auto-label-settings",
  "update-priority-instructions",
  "disconnect-mail-account",
]);

/** Settings keys this app owns. A user-scoped key is `u:<email>:<key>`, so the
 *  owner's address (often @gmail.com) must be stripped before matching or every
 *  other app's per-user setting would look like a mail setting. */
const MAIL_SETTING_KEY = /^mail(?:-|2[.:-])/;

const NON_MAILBOX_MAIL_SETTING_KEYS = new Set([
  "mail-2.last-used-account",
  "mail-2.account-signatures",
  "mail-2.has-used-mute",
  "mail-2.preferences",
]);

const ACTION_ONLY_GMAIL_READS = new Set([
  "list-gmail-drafts",
  "list-gmail-labels",
]);

/** Actions that write the fictional sample fixtures instead of Gmail. They sit
 *  in `MAILBOX_WRITE_ACTIONS` so the sample list still re-reads, but they cannot
 *  change a provider or boot read, so those keep the result they already hold. */
const SAMPLE_WRITE_ACTIONS = new Set([
  "update-sample-triage",
  "set-sample-importance",
  "update-sample-split-preferences",
]);

/** The reads that render sample rows: the only ones a sample write re-runs. */
const SAMPLE_WRITE_READS = new Set([
  "list-inbox-threads",
  "list-inbox-previews",
  "get-sample-thread",
]);

function isSampleWriteChange(event: SyncEventLike): boolean {
  const key = typeof event.key === "string" ? event.key : "";
  return event.source === "action" && SAMPLE_WRITE_ACTIONS.has(key);
}

const MAIL_ACCOUNT_SIGNATURES_SETTING_KEY = "mail-2.account-signatures";
const MAIL_ONBOARDING_STATE_APP_KEY = "mail-onboarding";

function stripUserSettingPrefix(key: string): string {
  return key.replace(/^u:[^:]*:/, "");
}

function isMailSettingKey(key: string): boolean {
  const stripped = stripUserSettingPrefix(key);
  return (
    MAIL_SETTING_KEY.test(stripped) &&
    !NON_MAILBOX_MAIL_SETTING_KEYS.has(stripped)
  );
}

export type SyncEventLike = {
  source?: string;
  key?: string;
  [field: string]: unknown;
};

const SCOPED_READS: Record<
  string,
  {
    actions: readonly string[];
    settingPrefixes: readonly string[];
    appStatePrefixes?: readonly string[];
  }
> = {
  "get-custom-view": {
    actions: [
      ...MAILBOX_WRITE_ACTIONS,
      "manage-custom-view",
      "send-gmail-draft",
    ],
    settingPrefixes: [],
    appStatePrefixes: [
      "custom-views:mail-2",
      "mail-2:sample-triage:",
      "mail-2:sample-sender-split:",
    ],
  },
  "get-inbox-density": {
    actions: ["update-inbox-density"],
    settingPrefixes: ["mail-2.inbox-density"],
  },
  "get-demo-mode": {
    actions: ["manage-demo-mode"],
    settingPrefixes: ["mail-2.demo-mode"],
  },
  "get-mail-quick-tips": {
    actions: ["update-mail-quick-tips"],
    settingPrefixes: ["mail-2.quick-tips"],
  },
  "get-mail-auto-advance": {
    actions: ["update-mail-auto-advance"],
    settingPrefixes: ["mail-auto-advance:"],
  },
  "get-mail-inbox-progress": {
    actions: ["update-mail-inbox-progress"],
    settingPrefixes: ["mail-2.inbox-progress:"],
  },
  "get-mail-account-preferences": {
    actions: ["update-mail-account-preferences"],
    settingPrefixes: ["mail-2.account-preferences"],
  },
  "get-last-used-mail-account": {
    actions: ["remember-mail-account"],
    settingPrefixes: ["mail-2.last-used-account"],
  },
  "list-booking-pages": {
    actions: ["manage-booking-page"],
    settingPrefixes: [],
    appStatePrefixes: ["mail-2:booking-page:"],
  },
  "list-local-calendar-events": {
    actions: ["manage-local-calendar-event"],
    settingPrefixes: [],
    appStatePrefixes: ["mail-2:local-calendar-event:"],
  },
};
const SCOPED_READS_REFRESH_ON_UNKNOWN_SOURCE = new Set([
  "list-booking-pages",
  "list-local-calendar-events",
]);

function scopedReadAffectedByChange(
  actionName: string,
  events: readonly SyncEventLike[],
): boolean {
  const scoped = SCOPED_READS[actionName];
  if (!scoped) return true;
  return events.some((event) => {
    const key = typeof event.key === "string" ? event.key : "";
    if (event.source === "action") return scoped.actions.includes(key);
    if (event.source === "settings") {
      const stripped = stripUserSettingPrefix(key);
      return scoped.settingPrefixes.some((prefix) =>
        stripped.startsWith(prefix),
      );
    }
    if (event.source === "app-state")
      return (scoped.appStatePrefixes ?? []).some((prefix) =>
        key.startsWith(prefix),
      );
    return SCOPED_READS_REFRESH_ON_UNKNOWN_SOURCE.has(actionName);
  });
}

export function isGmailReadQuery(queryKey: readonly unknown[]): boolean {
  return (
    queryKey[0] === "action" &&
    typeof queryKey[1] === "string" &&
    GMAIL_READ_ACTIONS.has(queryKey[1])
  );
}

export function mailReadAffectedByChange(
  events: readonly SyncEventLike[],
): boolean {
  return events.some((event) => {
    const key = typeof event.key === "string" ? event.key : "";
    if (event.source === "action")
      return !SAMPLE_WRITE_ACTIONS.has(key) && MAILBOX_WRITE_ACTIONS.has(key);
    // This app's own settings writes can change what a read returns (split
    // configuration, auto-label rules, the reminder label). Other apps' settings
    // and a theme change cannot, so they are not mail settings.
    if (event.source === "settings") return isMailSettingKey(key);
    return false;
  });
}

export const MAIL_OWN_WRITE_ACTIONS = new Set([
  ...MAILBOX_WRITE_ACTIONS,
  "activate-mail-summary",
  "adopt-gmail-connection",
  "bootstrap-watches",
  "create-availability-link",
  "create-bot-whisper",
  "delete-mail-snippet",
  "disconnect-mail-account",
  "dismiss-bot-whisper",
  "manage-custom-view",
  "dismiss-mail-summary-education",
  "evaluate-ai-split",
  "manage-booking-page",
  "manage-draft-sharing",
  "manage-local-calendar-event",
  "manage-whisper-bot",
  "post-mail-thread-comment",
  "prepare-mail-summary",
  "record-bulk-action",
  "record-mail-snippet-use",
  "record-priority-feedback",
  "remember-mail-account",
  "remember-mail-contact",
  "remove-mail-knowledge",
  "reply-to-bot-whisper",
  "reply-to-person",
  "reset-mail-demo",
  "resolve-failed-mail-writes",
  "save-mail-knowledge",
  "save-mail-snippet",
  "seed-mail-demo-split",
  "seed-qa-github-mail",
  "set-auto-archive-rule-enabled",
  "set-bot-whisper-mod",
  "set-calendar-visibility",
  "set-experience-profile",
  "set-unanswered-questions-mod",
  "share-mail-draft",
  "share-mail-thread",
  "undo-bulk-action",
  "unshare-mail-draft",
  "unshare-mail-thread",
  "update-bulk-action",
  "update-inbox-density",
  "update-mail-account-preferences",
  "update-mail-account-signature",
  "update-mail-auto-advance",
  "update-mail-auto-bcc-settings",
  "update-mail-draft-deferred",
  "update-mail-inbox-progress",
  "update-mail-motion-settings",
  "update-mail-onboarding-state",
  "update-mail-preferences",
  "update-mail-quick-tips",
  "update-mail-workflow-settings",
  "update-priority-instructions",
]);

const FRAMEWORK_READ_WRITERS = new Set([
  "set-feature-flag",
  "set-lab",
  "set-labs-show-all",
  "set-localization-preference",
  "set-theme-family",
]);

const FRAMEWORK_SETTING_KEY = /^(?:theme|theme-family|labs|localization)$/;
const FRAMEWORK_APP_STATE_KEY = /^(?:theme-family|labs)$/;

function changesAppRead(event: SyncEventLike): boolean {
  const key = typeof event.key === "string" ? event.key : "";
  if (event.source === "action")
    return MAIL_OWN_WRITE_ACTIONS.has(key) || FRAMEWORK_READ_WRITERS.has(key);
  if (event.source === "settings") {
    const stripped = stripUserSettingPrefix(key);
    return (
      key === "*" ||
      MAIL_SETTING_KEY.test(stripped) ||
      stripped === "experience-mods:mail-2" ||
      FRAMEWORK_SETTING_KEY.test(stripped)
    );
  }
  if (event.source === "app-state")
    return FRAMEWORK_APP_STATE_KEY.test(stripUserSettingPrefix(key));
  return true;
}

const PRIORITY_FEEDBACK_WRITE_ACTION = "record-priority-feedback";
const PRIORITY_FEEDBACK_SETTING_KEY = "mail-2.preferences";

/** The only read that shows the recorded feedback; every other read keeps its
 *  result when a conversation open records the implicit `opened` signal. */
const PRIORITY_FEEDBACK_READS = new Set(["get-mail-preferences"]);

function isPriorityFeedbackChange(event: SyncEventLike): boolean {
  const key = typeof event.key === "string" ? event.key : "";
  if (event.source === "action") return key === PRIORITY_FEEDBACK_WRITE_ACTION;
  if (event.source === "settings")
    return stripUserSettingPrefix(key) === PRIORITY_FEEDBACK_SETTING_KEY;
  return false;
}

const PAGE_STARTED_AT = performance.timeOrigin;
const CLOCK_SKEW_MS = 2_000;
const REPLAY_WINDOW_MS = 10_000;

function eventPredatesPageRead(event: SyncEventLike, readAt: number): boolean {
  return (
    performance.now() < REPLAY_WINDOW_MS &&
    readAt >= PAGE_STARTED_AT &&
    typeof event.version === "number" &&
    event.version > 0 &&
    event.version < PAGE_STARTED_AT - CLOCK_SKEW_MS
  );
}

const MAIL_DRAFT_WRITE_READS = new Set([
  "list-gmail-drafts",
  "get-gmail-draft",
  "get-gmail-thread",
  "prefetch-mail-thread",
  "get-selected-gmail-thread-metadata",
  "get-contact-recent-threads",
  "list-inbox-threads",
  "list-inbox-previews",
  "sync-mail-cache",
  "list-gmail-labels",
  "get-draft-sharing",
  "get-mail-draft-deferred",
]);

export function isMailDraftWriteRead(queryKey: readonly unknown[]): boolean {
  return (
    queryKey[0] === "action" &&
    typeof queryKey[1] === "string" &&
    MAIL_DRAFT_WRITE_READS.has(queryKey[1])
  );
}

export function mailGmailReadInvalidatePredicate(
  query: {
    queryKey: readonly unknown[];
    state?: { error?: unknown; dataUpdatedAt?: number };
  },
  allEvents: readonly SyncEventLike[],
): boolean {
  const readAt = query.state?.dataUpdatedAt ?? 0;
  const actionName =
    query.queryKey[0] === "action" && typeof query.queryKey[1] === "string"
      ? query.queryKey[1]
      : null;
  const ignoresDraftWrites =
    actionName !== null && !isMailDraftWriteRead(query.queryKey);
  const events = allEvents.filter(
    (event) =>
      !eventPredatesPageRead(event, readAt) &&
      !(
        ignoresDraftWrites &&
        event.source === "action" &&
        (event.key === "manage-gmail-draft" ||
          event.key === "discard-pending-mail-draft")
      ),
  );
  if (events.length === 0 && allEvents.length > 0) return false;
  if (actionName === "get-mail-account-signatures") {
    return events.some((event) => {
      const key = typeof event.key === "string" ? event.key : "";
      if (event.source === "action")
        return key === "update-mail-account-signature";
      if (event.source === "settings")
        return (
          stripUserSettingPrefix(key) === MAIL_ACCOUNT_SIGNATURES_SETTING_KEY
        );
      return false;
    });
  }
  if (actionName === "get-mail-onboarding-state") {
    return events.some((event) => {
      const key = typeof event.key === "string" ? event.key : "";
      if (event.source === "action")
        return (
          key === "update-mail-onboarding-state" ||
          key === "complete-mail-split-onboarding"
        );
      if (event.source === "app-state")
        return stripUserSettingPrefix(key) === MAIL_ONBOARDING_STATE_APP_KEY;
      return false;
    });
  }
  if (actionName && Object.hasOwn(SCOPED_READS, actionName))
    return scopedReadAffectedByChange(actionName, events);
  if (!isGmailReadQuery(query.queryKey)) {
    if (actionName === null) return events.some(changesAppRead);
    // The implicit `opened` signal and a local sample write are not mailbox
    // changes: only the read that shows them re-runs, so boot reads stay cached.
    const withoutFeedback = events.filter(
      (event) => !isPriorityFeedbackChange(event),
    );
    const unrelated = withoutFeedback.filter(
      (event) => !isSampleWriteChange(event),
    );
    if (
      PRIORITY_FEEDBACK_READS.has(actionName) &&
      withoutFeedback.length < events.length
    )
      return true;
    if (
      SAMPLE_WRITE_READS.has(actionName) &&
      unrelated.length < withoutFeedback.length
    )
      return true;
    return unrelated.some(changesAppRead);
  }
  // Settings can alter inbox splits, but cannot change draft membership.
  // A settings event during hydration otherwise queues a second page-one read.
  const providerEvents =
    actionName && ACTION_ONLY_GMAIL_READS.has(actionName)
      ? events.filter((event) => event.source === "action")
      : events;
  if (mailReadAffectedByChange(providerEvents)) return true;
  // A sample write cannot change a provider read; the list reads that render
  // sample rows are the only provider reads it re-runs.
  return Boolean(
    actionName &&
    SAMPLE_WRITE_READS.has(actionName) &&
    events.some(isSampleWriteChange),
  );
}

/**
 * The options the app's sync layer runs with. Kept in one place so the wiring is
 * covered by a test rather than only by root.tsx's one call site.
 */
export function mailSyncOptions<TClient>(queryClient: TClient) {
  return {
    queryClient,
    actionInvalidatePredicate: mailGmailReadInvalidatePredicate,
  };
}

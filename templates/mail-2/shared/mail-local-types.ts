import type { InboxThreadItem, ThreadReminderState } from "./inbox-threads.js";
import type { MailAutomation } from "./mail-automation.js";
import type { MailIdentityAlias } from "./mail-identity.js";
import type { MailSplitEvidence } from "./mail-message-eligibility.js";

export type MailSplitKind =
  | "important"
  | "other"
  | "inbox"
  | "custom"
  | "reminders";

export interface MailSplitDefinition {
  id: string;
  externalId: string;
  type: MailSplitKind;
  name: string;
  query: string;
  aiPrompt?: string | undefined;
  isDisabled: boolean;
  leaveThreadsInImportantOther: boolean;
  /**
   * True once the account actually chose this split's
   * `leaveThreadsInImportantOther` value. A split carried over from an older
   * save without this marker is read with the permissive default so its
   * threads stay in Important and Other.
   */
  leaveThreadsChosen?: boolean | undefined;
  hideWhenEmpty: boolean;
  calendarClassification?: boolean | undefined;
  templateId: string | null;
  labelIds: string[];
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
}

export interface MailSplitSettings {
  version: 1;
  revision: number;
  unifiedInbox: boolean;
  onboardingComplete: boolean;
  splits: MailSplitDefinition[];
  order: string[];
}

export interface MailLabelReference {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
  hidden?: boolean;
  color?:
    | {
        backgroundColor?: string | undefined;
        textColor?: string | undefined;
      }
    | undefined;
  identity?: "reminder-unread" | undefined;
}

export interface MailCacheScope {
  ownerId: string;
  orgId: string | null;
  accountEmail: string;
  connectionId: string;
}

export interface MailMessageMetadata {
  id: string;
  threadId: string;
  from: string;
  fromEmail: string;
  sender?: { name: string | null; email: string } | null | undefined;
  rawFrom?: string | null | undefined;
  senderResolutionVersion?: 1 | undefined;
  reminderMetadataVersion?: 1 | undefined;
  splitEvidence?: MailSplitEvidence | undefined;
  calendar?: MailCalendarMetadata["messages"][number] | undefined;
  toEmails: string[];
  ccEmails: string[];
  bccEmails?: string[] | undefined;
  recipientContacts?: Array<{ name: string | null; email: string }> | undefined;
  date: string;
  labelIds: string[];
  triggeredReminderId?: string | undefined;
  triggeredReminderLastMessageId?: string | undefined;
}

export interface MailSyncThread {
  classification?: MailAutomation | null;
  firstMessageSubject?: string;
  item: InboxThreadItem;
  messages: MailMessageMetadata[];
  historyId: string | null;
  mentioned?: boolean;
  documentInvitation?: boolean;
}

export interface LocalMailThread extends MailSyncThread {
  id: string;
  sort: number;
  inboxPageMatch?: boolean;
}

export interface MailListMembership {
  listId: string;
  threadId: string;
  sort: number;
}

export interface MailListState {
  id: string;
  pageToken: string | null;
  minSort: number | null;
  complete: boolean;
  totalEstimate: number | null;
  settingsRevision: number;
}

export interface MailThreadPatch {
  messageIds?: string[];
  addLabelIds?: string[];
  removeLabelIds?: string[];
  reminder?: ThreadReminderState | null;
}

export interface MailCacheModifier {
  id: string;
  threadId: string;
  sequence: number;
  patch: MailThreadPatch;
  status: "queued" | "sending" | "rejected";
  attempts: number;
  queuedAt: number;
  nextAttemptAt: number;
  errorCode?: string;
}

export interface MailAutoLabelMapping {
  id: string;
  providerId: string | null;
}

export interface MailRoutingContext {
  accountEmail: string;
  aliases?: readonly MailIdentityAlias[];
  labels?: readonly MailLabelReference[];
  autoLabels?: readonly MailAutoLabelMapping[];
}

export interface MailSyncProfile {
  backgroundPaused?: boolean;
  /** Why the answer came from the mirror; absent means a provider limit. */
  pauseCause?: "provider" | "deployment";
  kind: "profile";
  accountEmail: string;
  connectionId: string;
  historyId: string;
  aliases: MailIdentityAlias[];
}

export interface MailSyncPage {
  /**
   * Set when the page was answered from the SQL mirror because Gmail is paused
   * or backing off. A marked page is cached mail, never proof that the list is
   * empty or fully scanned.
   */
  backgroundPaused?: boolean;
  pauseCause?: "provider" | "deployment";
  mirrorComplete?: boolean | undefined;
  kind: "page";
  accountEmail: string;
  connectionId: string;
  listId: string;
  settingsRevision: number;
  autoLabels?: MailAutoLabelMapping[];
  threads: MailSyncThread[];
  deletedThreadIds?: string[];
  nextPageToken: string | null;
  resultSizeEstimate: number;
}

export interface MailPendingHistoryThread {
  threadId: string;
  historyId: string;
}

export type MailHistoryChange = {
  threadId: string;
  messageId: string;
  historyId: string;
} & (
  | {
      type: "labels-added" | "labels-removed" | "message-labels";
      labelIds: string[];
    }
  | { type: "message-deleted" | "message-added"; labelIds?: string[] }
);

export interface MailHistoryPage {
  kind: "history";
  accountEmail: string;
  connectionId: string;
  threads: MailSyncThread[];
  deletedThreadIds: string[];
  nextPageToken: string | null;
  historyId: string;
  resetRequired: boolean;
  pendingThreads?: MailPendingHistoryThread[];
  changes?: MailHistoryChange[];
}

export interface MailSyncThreadResult {
  /** Answered from the SQL mirror while Gmail is paused; see `MailSyncPage`. */
  backgroundPaused?: boolean;
  kind: "thread";
  accountEmail: string;
  connectionId: string;
  threadId: string;
  thread: MailSyncThread | null;
}

export interface MailCalendarMetadata {
  kind: "calendar-metadata";
  accountEmail: string;
  connectionId: string;
  threadId: string;
  historyId: string;
  messages: Array<{
    messageId: string;
    isAutoreply: boolean;
    hidden?: boolean | undefined;
    triggeredReminder?: boolean | undefined;
    attachments: Array<{
      filename: string;
      mimeType: string;
      inline: boolean | null;
      calendarMethod: string | null;
    }>;
  }>;
}

type MailCalendarMetadataPending = Pick<
  MailCalendarMetadata,
  "accountEmail" | "connectionId" | "threadId"
> & { kind: "calendar-metadata-pending" };

export type MailSyncResponse =
  | MailSyncProfile
  | MailSyncPage
  | MailHistoryPage
  | MailSyncThreadResult
  | MailCalendarMetadata
  | MailCalendarMetadataPending;

export type MailSyncRequest = {
  accountEmail: string;
} & (
  | { mode: "profile"; refresh?: boolean }
  | {
      mode: "page";
      listId: string;
      pageToken?: string;
      visibleRowCount?: number;
      loadOlder?: boolean;
    }
  | { mode: "thread"; threadId: string }
  | { mode: "calendar-metadata"; threadId: string; acceptPending?: true }
  | {
      mode: "history";
      startHistoryId: string;
      hydrationLimit?: number;
      pageToken?: string;
      visibleThreadIds?: string[];
      cachedThreadIds?: string[];
      unscoredThreadIds?: string[];
      pendingThreads?: MailPendingHistoryThread[];
    }
);

export interface MailSplitConfiguration {
  accountEmail: string;
  settings: MailSplitSettings;
  labels: MailLabelReference[];
  autoLabels?: MailAutoLabelMapping[] | undefined;
  canUseAutoLabels?: boolean | undefined;
}

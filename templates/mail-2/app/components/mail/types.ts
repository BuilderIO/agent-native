import type {
  InboxThreadItem as SharedInboxThreadItem,
  InboxThreadsResult as SharedInboxThreadsResult,
} from "../../../shared/inbox-threads.js";
export type { InboxConnectionAccount } from "../../../shared/inbox-threads.js";
export type { ThreadReminderState } from "../../../shared/inbox-threads.js";

export interface InboxSplit {
  id: string;
  name: string;
  total?: number;
  unread?: number;
  complete?: boolean;
  hasMore?: boolean;
  capped?: boolean;
  ownLabelIds?: readonly string[] | undefined;
  /** Hover description for the split tab, resolved from the split query. */
  description?: string;
  /** Go-to chord shown under the description. */
  shortcut?: { label: string; keys: string[] };
}

export type InboxThreadItem = SharedInboxThreadItem;
export type InboxThreadsResult = SharedInboxThreadsResult;

export type MailPanel = "contact" | "settings" | "calendar";

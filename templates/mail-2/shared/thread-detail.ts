import type { InboxThreadItem } from "./inbox-threads.js";

export interface InboxMessageAttachment {
  partId?: string;
  attachmentId?: string;
  id: string;
  name: string;
  type: string;
  inline: boolean;
  size?: number;
  contentId?: string;
  disposition?: string;
}

export interface InboxThreadMessage {
  id: string;
  subject?: string;
  firstInThread?: boolean;
  labelIds?: string[];
  from: string;
  fromEmail: string;
  inSent?: boolean;
  to: string;
  cc?: string;
  bcc?: string;
  replyTo?: string;
  messageId?: string;
  references?: string;
  inReplyTo?: string;
  listId?: string;
  listUnsubscribe?: string;
  /**
   * `List-Unsubscribe-Post` header, reduced to the one-click capability the
   * source keeps: true only for "List-Unsubscribe=One-Click".
   */
  listUnsubscribePost?: boolean;
  triggeredReminderId?: string;
  date: string;
  bodyText: string;
  untrustedBodyHtml?: string;
  htmlStatus?: "available" | "unavailable";
  attachments?: InboxMessageAttachment[];
}

export const GMAIL_HTML_READ_VERSION = 1;

export interface InboxThreadDetailResult {
  threadId: string;
  htmlReadVersion?: number;
  item?: InboxThreadItem;
  messages: InboxThreadMessage[];
}

/**
 * A body prefetch the deployment's thread-read allowance could not cover. It is
 * not an error (nothing failed) and not an empty conversation (which would look
 * like a thread with no messages), so the caller leaves the row un-prefetched
 * and the reader fetches the body when the user actually opens it.
 */
export interface PrefetchMailThreadSkipped {
  /**
   * `on-open`: bodies are fetched from Gmail only when the person opens the
   * conversation, so prefetch never reads Gmail. `budget` is the older reason.
   */
  skipped: "budget" | "on-open";
  threadId: string;
}

export function isPrefetchMailThreadSkipped(
  value: InboxThreadDetailResult | PrefetchMailThreadSkipped,
): value is PrefetchMailThreadSkipped {
  const skipped = (value as PrefetchMailThreadSkipped).skipped;
  return skipped === "budget" || skipped === "on-open";
}

export interface MailThreadComment {
  id: string;
  threadId: string;
  authorEmail: string;
  body: string;
  createdAt: number;
  isPublic?: boolean;
}

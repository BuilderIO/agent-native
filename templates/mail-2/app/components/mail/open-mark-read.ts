import { resolveReminderUnreadLabel } from "../../../shared/reminder-label";
import {
  GMAIL_HTML_READ_VERSION,
  type InboxThreadDetailResult,
} from "../../../shared/thread-detail";

export const OPEN_READ_RETRY_BASE_MS = 1_000;
export const OPEN_READ_RETRY_MAX_MS = 30_000;
export const OPEN_READ_RETRY_LIMIT = 5;

export function openReadRetryDelay(failures: number): number {
  return Math.min(
    OPEN_READ_RETRY_BASE_MS * 2 ** Math.max(0, failures - 1),
    OPEN_READ_RETRY_MAX_MS,
  );
}

export function canMarkOpenedThreadRead(input: {
  threadId: string | null;
  selectedThreadId: string | null;
  readyThreadId: string | null;
  focused: boolean;
  unread: boolean;
}): boolean {
  return (
    !!input.threadId &&
    input.threadId === input.selectedThreadId &&
    input.threadId === input.readyThreadId &&
    input.focused &&
    input.unread &&
    !/^draft[0-9a-f]{16}$/.test(input.threadId)
  );
}

export function matchingThreadDetail<T extends { threadId: string }>(
  threadId: string | null,
  detail: T | null | undefined,
): T | undefined {
  return threadId && detail?.threadId === threadId ? detail : undefined;
}

export function cachedThreadHasCurrentHtml(detail: InboxThreadDetailResult) {
  return (
    (detail.htmlReadVersion ?? 0) >= GMAIL_HTML_READ_VERSION ||
    detail.messages.every((message) => message.htmlStatus === "available")
  );
}

export function reminderUnreadMessages(
  labels: readonly {
    id: string;
    name: string;
    type?: string | undefined;
    identity?: string | undefined;
  }[],
  messages: readonly { id: string; labelIds?: string[] }[],
): { labelId: string; messageIds: string[] } | undefined {
  const label = resolveReminderUnreadLabel(labels);
  if (!label) return undefined;
  const messageIds = messages
    .filter((item) => item.labelIds?.includes(label.id))
    .map((item) => item.id);
  return messageIds.length ? { labelId: label.id, messageIds } : undefined;
}

export function pendingReminderMessages(
  reminder: ReturnType<typeof reminderUnreadMessages>,
  attempted: { labelId: string | undefined; ids: Set<string> },
) {
  if (attempted.labelId !== reminder?.labelId) {
    attempted.labelId = reminder?.labelId;
    attempted.ids.clear();
  }
  const active = new Set(reminder?.messageIds ?? []);
  for (const id of attempted.ids) if (!active.has(id)) attempted.ids.delete(id);
  const messageIds = reminder?.messageIds.filter(
    (id) => !attempted.ids.has(id),
  );
  return reminder && messageIds?.length
    ? { labelId: reminder.labelId, messageIds }
    : undefined;
}

export function pendingOpenRead(input: {
  unread: boolean;
  reminderUnread: ReturnType<typeof reminderUnreadMessages>;
  attempt: { ordinary: boolean; reminder: boolean };
}) {
  return {
    ordinary: input.unread,
    reminder: input.reminderUnread,
  };
}

export function rearmOpenReadAttempt(
  attempt: { ordinary: boolean; reminder: boolean },
  unread: boolean,
  reminderCleared: boolean,
) {
  if (!unread) attempt.ordinary = false;
  if (reminderCleared) attempt.reminder = false;
}

export function unreadMessageIds(
  messages: readonly { id: string; labelIds?: string[] }[],
): string[] {
  return messages
    .filter((message) => message.labelIds?.includes("UNREAD"))
    .map((message) => message.id);
}

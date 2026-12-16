import { selectThreadContact } from "../../server/lib/contact-selection.js";
import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type { MailConnectionState } from "../../shared/mail-connection-state.js";
import { applyMailModifiers } from "../../shared/mail-local-model.js";
import type {
  LocalMailThread,
  MailCacheModifier,
} from "../../shared/mail-local-types.js";

export interface LocalContactRelated {
  contact: { email: string; name: string };
  items: InboxThreadItem[];
}

export const CONTACT_RECENT_LIMIT = 4;

/** The local cache is partial, so a short local list may have a server gap. */
export function recentFromServerNeeded(
  local: { items: readonly unknown[] } | null,
): boolean {
  return !local || local.items.length < CONTACT_RECENT_LIMIT;
}

export function hasVerifiedLocalContactConnection(
  query: {
    isSuccess: boolean;
    isError: boolean;
    isFetching: boolean;
    data?: MailConnectionState;
  },
  accountEmail: string,
): boolean {
  if (
    !query.isSuccess ||
    query.isError ||
    query.isFetching ||
    !accountEmail.trim()
  )
    return false;
  return (
    query.data?.accounts.some(
      (account) =>
        account.status === "connected" &&
        account.accountEmail.trim().toLowerCase() ===
          accountEmail.trim().toLowerCase(),
    ) ?? false
  );
}

function participants(thread: LocalMailThread): string[] {
  return thread.messages
    .flatMap((message) => [
      message.fromEmail,
      ...message.toEmails,
      ...message.ccEmails,
      ...(message.bccEmails ?? []),
    ])
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function localContactRelated(
  threads: readonly LocalMailThread[],
  selectedThreadId: string,
  openThreadId: string | null,
  isOwn: (email: string) => boolean,
  modifiers: readonly MailCacheModifier[],
  folder?: "spam" | "trash",
  messageId?: string | null,
): LocalContactRelated | null {
  const selected = threads.find((thread) => thread.id === selectedThreadId);
  if (!selected) return null;
  const nonDrafts = selected.messages.filter(
    (message) => !message.labelIds.includes("DRAFT"),
  );
  const visible = nonDrafts.filter((message) =>
    folder === "spam"
      ? message.labelIds.includes("SPAM")
      : folder === "trash"
        ? message.labelIds.includes("TRASH")
        : !message.labelIds.some(
            (label) => label === "SPAM" || label === "TRASH",
          ),
  );
  const messages = visible.length ? visible : nonDrafts;
  const toContactMessage = (message: LocalMailThread["messages"][number]) => ({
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
  });
  const selectedContact = selectThreadContact(
    messages.map(toContactMessage),
    isOwn,
    messageId,
    selected.messages.map(toContactMessage),
  );
  const email = selectedContact?.email.trim().toLowerCase();
  if (!email || isOwn(email)) return null;
  const sender = messages.find(
    (message) => message.fromEmail.trim().toLowerCase() === email,
  );
  if (!sender) return null;
  const profile: LocalMailThread[] = [];
  for (const thread of threads) {
    if (!participants(thread).includes(email)) continue;
    if (
      thread.id.startsWith("draft") &&
      /^[a-f0-9]{16}$/.test(thread.id.slice(5))
    )
      continue;
    const index = profile.findIndex((entry) => thread.sort > entry.sort);
    if (index < 0) {
      if (profile.length < 5) profile.push(thread);
    } else {
      profile.splice(index, 0, thread);
      if (profile.length > 5) profile.pop();
    }
  }
  const items = profile
    .filter(
      (thread) =>
        thread.id !== selectedThreadId &&
        thread.id !== openThreadId &&
        thread.firstMessageSubject !== undefined,
    )
    .slice(0, CONTACT_RECENT_LIMIT)
    .map((thread) => {
      const item = applyMailModifiers(thread, modifiers).item;
      return {
        id: item.id,
        threadId: item.threadId,
        from: item.from,
        fromEmail: item.fromEmail,
        participantCount: item.participantCount,
        messageCount: item.messageCount,
        subject: thread.firstMessageSubject!,
        snippet: "",
        date: item.date,
        isUnread: item.isUnread,
        isStarred: item.isStarred,
        ...(item.hasAttachments === undefined
          ? {}
          : { hasAttachments: item.hasAttachments }),
        labels: item.labels,
      };
    });
  return items.length
    ? { contact: { email, name: sender.from || email }, items }
    : null;
}

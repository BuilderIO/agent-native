export interface ContactSelectionContact {
  email: string;
  name?: string;
}

export interface ContactSelectionMessage {
  id: string;
  sender: ContactSelectionContact | null;
  recipients: readonly ContactSelectionContact[];
  unread: boolean;
  hasDraft: boolean;
}

export function singleRecipientDisplayName(
  header: string,
  emails: readonly string[],
): string | undefined {
  if (emails.length !== 1) return undefined;
  const match = header
    .trim()
    .match(/^(?:"([^"\\]*)"|([^",;<>]+))\s*<([^<>]+)>$/);
  if (
    !match ||
    match[3]?.trim().toLowerCase() !== emails[0]?.trim().toLowerCase()
  )
    return undefined;
  const name = (match[1] ?? match[2] ?? "").trim();
  return name && !/[\x00-\x1f\x7f]/.test(name) && !name.includes("=?")
    ? name
    : undefined;
}

export function visibleContactMessages<T extends { labelIds: string[] | null }>(
  messages: readonly T[],
  folder?: "spam" | "trash",
): T[] {
  const nonDrafts = messages.filter(
    (message) => !message.labelIds?.includes("DRAFT"),
  );
  const visible = nonDrafts.filter((message) =>
    folder === "spam"
      ? message.labelIds?.includes("SPAM")
      : folder === "trash"
        ? message.labelIds?.includes("TRASH")
        : !message.labelIds?.some(
            (label) => label === "SPAM" || label === "TRASH",
          ),
  );
  return visible.length ? visible : nonDrafts;
}

export function selectThreadContact(
  messages: readonly ContactSelectionMessage[],
  isOwn: (email: string) => boolean,
  expandedMessageId?: string | null,
  allMessages: readonly ContactSelectionMessage[] = messages,
): ContactSelectionContact | null {
  const usable = (
    contact: ContactSelectionContact | null | undefined,
  ): contact is ContactSelectionContact => Boolean(contact?.email.trim());
  const notOwn = (
    contact: ContactSelectionContact | null | undefined,
  ): contact is ContactSelectionContact =>
    usable(contact) && !isOwn(contact.email);

  const expanded = expandedMessageId
    ? allMessages.find((message) => message.id === expandedMessageId)
    : undefined;
  if (expanded) {
    if (notOwn(expanded.sender)) return expanded.sender;
    const recipient = expanded.recipients.find(notOwn);
    if (recipient) return recipient;
  }

  const priority: ContactSelectionMessage[] = [];
  const read: ContactSelectionMessage[] = [];
  for (const message of messages) {
    (message.unread || message.hasDraft ? priority : read).push(message);
  }
  const senders = [...priority, ...read.reverse()].map(
    (message) => message.sender,
  );
  const otherSender = senders.find(notOwn);
  if (otherSender) return otherSender;

  const recipients = messages.flatMap((message) => message.recipients);
  return (
    recipients.find(notOwn) ??
    senders.find(usable) ??
    recipients.find(usable) ??
    null
  );
}

import {
  parseDraftRecipientList,
  type InboxThreadSender,
} from "../../../shared/inbox-threads";
import { isSystemReminderSender } from "../../../shared/mail-message-eligibility";
import { senderName } from "./sender-name";
import type { InboxThreadItem } from "./types";

export const ME_LABEL = "Me";

export interface InboxSenderLabelModel {
  /** Names in message order; the list collapses to first and last when crowded. */
  names: string[];
  draft: boolean;
  /** Recipient names shown after "Draft to". */
  draftRecipients: string[];
  autoDraft?: boolean;
}

function isMe(email: string, accountEmail: string | null | undefined) {
  return (
    Boolean(email) &&
    email.trim().toLowerCase() === accountEmail?.trim().toLowerCase()
  );
}

function shortName(name: string, email: string) {
  const bare = name.trim();
  if (!bare || (email && bare.toLowerCase() === email.toLowerCase())) {
    return (email || bare).split("@")[0] ?? "";
  }
  return senderName(bare, email, false);
}

function formatRecipientContacts(
  contacts: readonly InboxThreadSender[],
  accountEmail: string | null | undefined,
  meLabel: string,
): string[] {
  const single = contacts.length === 1;
  return contacts.map((contact) => {
    if (isMe(contact.email, accountEmail)) return meLabel;
    if (single) {
      return contact.name
        ? senderName(contact.name, contact.email, true)
        : contact.email;
    }
    return contact.name
      ? shortName(contact.name, contact.email)
      : (contact.email.split("@")[0] ?? contact.email);
  });
}

function recipientNames(
  draftRecipient: string,
  accountEmail: string | null | undefined,
  meLabel: string,
) {
  const parsed = parseDraftRecipientList(draftRecipient);
  if (parsed.length > 0) {
    return formatRecipientContacts(parsed, accountEmail, meLabel);
  }
  const entries = draftRecipient
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.map((entry) =>
    isMe(entry, accountEmail)
      ? meLabel
      : entries.length > 1 || /^[^<>\s]+@[^<>\s]+$/.test(entry)
        ? (entry.split("@")[0] ?? entry)
        : entry,
  );
}

/**
 * Thread senders as the list shows them: every distinct sender in message
 * order, one full name when alone, first names when several, and the account
 * holder as "Me" (dropped from a group unless they are the only sender).
 * Returns null when the item carries no sender list.
 */
export function inboxSenderLabel(
  item: Pick<
    InboxThreadItem,
    | "from"
    | "fromEmail"
    | "senders"
    | "toEmails"
    | "draftRecipient"
    | "draftRecipientContacts"
  > & { labels?: readonly string[] | undefined },
  accountEmail: string | null | undefined,
  meLabel = ME_LABEL,
  loneDraftAddress: "local" | "full" = "local",
): InboxSenderLabelModel | null {
  const rawDraftRecipients = item.draftRecipientContacts?.length
    ? formatRecipientContacts(
        item.draftRecipientContacts,
        accountEmail,
        meLabel,
      )
    : item.draftRecipient
      ? recipientNames(item.draftRecipient, accountEmail, meLabel)
      : [];
  const loneRecipient =
    loneDraftAddress === "local" && rawDraftRecipients.length === 1
      ? rawDraftRecipients[0]
      : undefined;
  const draftRecipients =
    loneRecipient !== undefined && /^[^<>\s]+@[^<>\s]+$/.test(loneRecipient)
      ? [loneRecipient.split("@")[0] ?? loneRecipient]
      : rawDraftRecipients;
  const standaloneDraft = Boolean(
    item.labels?.includes("DRAFT") &&
    !item.labels.includes("INBOX") &&
    !item.labels.includes("SENT"),
  );
  const draft = draftRecipients.length > 0 || standaloneDraft;
  if (!item.senders?.length) {
    return draft ? { names: [], draft, draftRecipients } : null;
  }
  const nonReminderSenders = item.senders.filter(
    (sender) => !isSystemReminderSender(sender.email),
  );
  const visibleSenders =
    nonReminderSenders.length > 0 ? nonReminderSenders : item.senders;
  const everyoneMe = visibleSenders.every((sender) =>
    isMe(sender.email, accountEmail),
  );
  if (
    everyoneMe &&
    item.labels?.includes("SENT") &&
    !item.labels.includes("INBOX")
  ) {
    const recipients = (item.toEmails ?? [])
      .filter((email) => !isMe(email, accountEmail))
      .map((email) => ({ name: "", email }));
    if (recipients.length > 0) {
      return {
        names: formatRecipientContacts(recipients, accountEmail, meLabel),
        draft,
        draftRecipients,
      };
    }
  }
  const others = visibleSenders.filter(
    (sender) => !isMe(sender.email, accountEmail),
  );
  const contacts = everyoneMe
    ? visibleSenders.slice(0, 1)
    : visibleSenders.length > 1
      ? others
      : visibleSenders;
  const single = contacts.length === 1;
  const names = contacts.map((contact) => {
    if (isMe(contact.email, accountEmail)) return meLabel;
    if (single) {
      const rawName =
        contact.name ||
        (contact.email.toLowerCase() === item.fromEmail.toLowerCase()
          ? item.from
          : "");
      return senderName(rawName, contact.email, true);
    }
    return shortName(contact.name, contact.email);
  });
  return { names, draft, draftRecipients };
}

/** First name, then the ellipsis marker and every remaining name. */
export function collapseSenderNames(names: string[]) {
  return names.length > 2
    ? `${names[0]} .. ${names.slice(1).join(", ")}`
    : names.join(", ");
}

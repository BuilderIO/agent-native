import { isMailLabEnabled } from "../../../shared/mail-labs";
import {
  isValidRecipientAddress,
  normalizeRecipientAddress,
  splitRecipientList,
} from "../../../shared/mail-recipient";
import type { InboxThreadItem, MailPanel } from "./types";

export function parseRecipients(value: string): string[] | null {
  const recipients = splitRecipientList(value).map(normalizeRecipientAddress);
  if (recipients.some((email) => !isValidRecipientAddress(email))) {
    return null;
  }
  return recipients;
}

export function localDateKey(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getReplyThreading(
  item: InboxThreadItem | null,
  threadId: string | null,
) {
  if (!item || !threadId) return null;
  const references = (item.rfc822MessageIdsByMessage ?? [])
    .flatMap((ids) => ids ?? [])
    .map((id) => id.trim())
    .filter(Boolean)
    .join(" ");
  const referenceIds = references.split(/[ \t]+/).filter(Boolean);
  const inReplyToRfc822Id = referenceIds[referenceIds.length - 1];
  if (!inReplyToRfc822Id) return null;
  return { threadId, inReplyToRfc822Id, references };
}

export type ReplyBinding = {
  threadId: string;
  subject: string;
  threading: NonNullable<ReturnType<typeof getReplyThreading>>;
};

/**
 * An open reply stays bound to the conversation it was opened on: the binding
 * is taken once while that conversation is selected and kept until the
 * composer closes, so navigating elsewhere never re-targets it.
 */
export function nextReplyBinding(
  current: ReplyBinding | null,
  replyOpen: boolean,
  item: InboxThreadItem | null,
  threadId: string | null,
): ReplyBinding | null {
  if (!replyOpen) return null;
  if (current) return current;
  if (!item || item.threadId !== threadId) return null;
  const threading = getReplyThreading(item, threadId);
  return threading
    ? { threadId: item.threadId, subject: item.subject, threading }
    : null;
}

export function resolvePanel(value: string | null): MailPanel {
  if (value === "settings") return value;
  if (value === "calendar" && isMailLabEnabled("calendar")) return value;
  return "contact";
}

export type FoldedContactPanel = { threadId: string } | null;

export function contactPanelViewportChange(input: {
  wasPhone: boolean;
  isPhone: boolean;
  threadId: string | null;
  panel: string | null;
  folded: FoldedContactPanel;
}): { folded: FoldedContactPanel; update: { panel: string | null } | null } {
  const { wasPhone, isPhone, threadId, panel, folded } = input;
  if (wasPhone && !isPhone) {
    if (folded && threadId === folded.threadId && panel === null) {
      return { folded: null, update: { panel: "contact" } };
    }
    return { folded: null, update: null };
  }
  return { folded, update: null };
}

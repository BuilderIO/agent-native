import type { InboxThreadItem } from "./types";

const ADDRESS =
  /^(?:"?([^"<]*?)"?\s*)?<([^<>\s]+@[^<>\s]+)>$|^([^<>\s,;]+@[^<>\s,;]+)$/;

/**
 * The context pane's contact card for a new message: the first recipient typed
 * into To. It carries no thread, so the card shows who they are without
 * reading any conversation.
 */
export function composeRecipientContactItem(
  to: string | null | undefined,
  excludeEmail?: string,
): InboxThreadItem | null {
  for (const part of (to ?? "").split(/[,;]/)) {
    const match = ADDRESS.exec(part.trim());
    if (!match) continue;
    const email = (match[2] ?? match[3] ?? "").trim();
    if (!email || email.toLowerCase() === excludeEmail?.trim().toLowerCase())
      continue;
    const name = (match[1] ?? "").trim();
    return {
      id: `compose-recipient:${email.toLowerCase()}`,
      threadId: "",
      from: name || email,
      fromEmail: email,
      participantCount: 1,
      messageCount: 0,
      subject: "",
      snippet: "",
      date: "",
      isUnread: false,
      isStarred: false,
      labels: [],
    };
  }
  return null;
}

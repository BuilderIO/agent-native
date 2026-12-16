import {
  replyAccountEmail,
  replyAllRecipients,
} from "../../../shared/reply-recipients";
import type { InboxThreadMessage } from "../../../shared/thread-detail";
export { replyAccountEmail, replyAllRecipients };
import { initialSelectedMessage } from "./thread-message-state";

export function isUnsentMessage(message: Pick<InboxThreadMessage, "labelIds">) {
  return Boolean(
    message.labelIds?.some((label) => label === "DRAFT" || label === "CHAT"),
  );
}

export function replyAllMessage(
  messages: InboxThreadMessage[] | undefined,
  threadId: string | null,
  focused: { threadId: string; messageId: string } | null,
  showTrashedMessageMarkers = true,
) {
  const received = (messages ?? []).filter(
    (message) => !isUnsentMessage(message),
  );
  return (
    received.find(
      (message) =>
        focused?.threadId === threadId && message.id === focused.messageId,
    ) ?? initialSelectedMessage(received, showTrashedMessageMarkers)
  );
}

// (createOrReplaceDraftAsync -> fromLastMessage). A message we only hold
// locally (a just-sent reply, which has no RFC Message-ID until the provider
// copy syncs) threads onto the nearest earlier message that has one.
function threadingSource(
  message: InboxThreadMessage,
  messages: readonly InboxThreadMessage[] | undefined,
) {
  if (message.messageId || !messages) return message;
  const at = messages.findIndex((candidate) => candidate.id === message.id);
  for (let index = (at < 0 ? messages.length : at) - 1; index >= 0; index--) {
    if (messages[index]!.messageId) return messages[index]!;
  }
  return message;
}

export function replyThreading(
  message: InboxThreadMessage,
  threadId: string,
  messages?: readonly InboxThreadMessage[],
) {
  const source = threadingSource(message, messages);
  if (!source.messageId) return null;
  const references = (source.references ?? "").split(/\s+/).filter(Boolean);
  const previous = references.length
    ? [...new Set(references)]
    : source.inReplyTo
      ? [source.inReplyTo]
      : [];
  return {
    threadId,
    inReplyToRfc822Id: source.messageId,
    references: [...previous, source.messageId].join(" "),
  };
}

export function replyMessageReady(
  message: InboxThreadMessage | undefined,
  dataSource: string | undefined,
  accountEmail: string | undefined,
  all: boolean,
  messages?: readonly InboxThreadMessage[],
): boolean {
  if (!message) return false;
  if (dataSource !== "gmail") return true;
  return Boolean(
    threadingSource(message, messages).messageId &&
    // Unknown recipients are not empty ones: reply-all waits for to and cc.
    (!all ||
      Boolean(
        accountEmail && message.to !== undefined && message.cc !== undefined,
      )) &&
    replyAllRecipients(message, accountEmail ?? "").to.length > 0,
  );
}

import { canCollapseThreadMessage } from "./thread-message-cycle";

type MessageState = {
  id: string;
  triggeredReminderId?: string;
  labelIds?: string[];
  mailData?: { sharing?: { sharedAt?: number; unsharedAt?: number } };
};

// Outside Trash and search views, trashed message content uses disclosures.
// The display flag changes presentation only; provider labels remain intact.
function isTrashedMessage(
  message: MessageState,
  showTrashedMessageMarkers: boolean,
) {
  return (
    showTrashedMessageMarkers && Boolean(message.labelIds?.includes("TRASH"))
  );
}

export function initialExpandedMessageIds(
  messages: readonly MessageState[],
  showTrashedMessageMarkers = true,
  expandReadMessages = false,
) {
  const expanded = new Set(
    messages
      .filter(
        (message) =>
          !isTrashedMessage(message, showTrashedMessageMarkers) &&
          (expandReadMessages ||
            message.labelIds?.includes("UNREAD") ||
            message.labelIds?.includes("DRAFT") ||
            (!!message.mailData?.sharing?.sharedAt &&
              !message.mailData.sharing.unsharedAt)),
      )
      .map((message) => message.id),
  );
  const last = [...messages]
    .reverse()
    .find((message) => !isTrashedMessage(message, showTrashedMessageMarkers));
  if (last) expanded.add(last.id);
  if (last?.labelIds?.includes("DRAFT")) {
    const anchor = [...messages]
      .reverse()
      .find(
        (message) =>
          !message.labelIds?.includes("DRAFT") &&
          !isTrashedMessage(message, showTrashedMessageMarkers),
      );
    if (anchor) expanded.add(anchor.id);
  }
  return expanded;
}

export function initialSelectedMessage<T extends MessageState>(
  messages: readonly T[],
  showTrashedMessageMarkers = true,
): T | undefined {
  const expanded = initialExpandedMessageIds(
    messages,
    showTrashedMessageMarkers,
  );
  const nonDraft = (message: T) => !message.labelIds?.includes("DRAFT");
  return (
    messages.find(
      (message) => nonDraft(message) && message.labelIds?.includes("UNREAD"),
    ) ??
    messages.find((message) => nonDraft(message) && expanded.has(message.id)) ??
    messages.find(
      (message) =>
        nonDraft(message) &&
        !isTrashedMessage(message, showTrashedMessageMarkers),
    ) ??
    messages.find((message) => message.labelIds?.includes("UNREAD")) ??
    messages.find((message) => expanded.has(message.id)) ??
    messages.find(
      (message) => !isTrashedMessage(message, showTrashedMessageMarkers),
    ) ??
    messages[messages.length - 1]
  );
}

export function toggleAllMessages(
  messages: readonly MessageState[],
  expandedIds: ReadonlySet<string>,
  showTrashedMessageMarkers = true,
) {
  const allExpanded =
    messages.length > 0 &&
    messages.every((message) => expandedIds.has(message.id));
  return allExpanded
    ? new Set(
        messages
          .filter(
            (message) =>
              !canCollapseThreadMessage(
                messages,
                message.id,
                showTrashedMessageMarkers,
              ),
          )
          .map((message) => message.id),
      )
    : new Set(messages.map((message) => message.id));
}

export function enteredThreadMessageIndex(
  messages: readonly MessageState[],
  focusedMessageId?: string,
  showTrashedMessageMarkers = true,
) {
  const focused = messages.findIndex(
    (message) => message.id === focusedMessageId,
  );
  if (focused >= 0) return focused;
  const initial = initialSelectedMessage(messages, showTrashedMessageMarkers);
  const index = initial ? messages.indexOf(initial) : -1;
  return index >= 0 ? index : null;
}

// The reminder row follows the message the reminder came back on, and only
// while no reply has arrived after it.
export function reminderReturnedMessageId(messages: readonly MessageState[]) {
  const index = messages.reduce(
    (found, message, at) => (message.triggeredReminderId ? at : found),
    -1,
  );
  if (index < 0) return undefined;
  return messages
    .slice(index + 1)
    .every((message) => message.triggeredReminderId)
    ? messages[index]?.id
    : undefined;
}

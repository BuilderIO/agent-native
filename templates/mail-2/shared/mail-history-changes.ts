import { distinctInboxSenders } from "./inbox-threads.js";
import { localThreadFromSync } from "./mail-local-model.js";
import type { LocalMailThread, MailHistoryChange } from "./mail-local-types.js";

export function applyMailHistoryChanges(
  base: LocalMailThread,
  changes: readonly MailHistoryChange[],
  metadataPending: boolean,
): LocalMailThread | null {
  const applicable = changes
    .filter((change) => {
      if (!/^\d{1,32}$/.test(change.historyId))
        throw new Error("Mail history returned an unreadable change version.");
      return (
        !base.historyId || BigInt(change.historyId) > BigInt(base.historyId)
      );
    })
    .sort((a, b) =>
      BigInt(a.historyId) < BigInt(b.historyId)
        ? -1
        : BigInt(a.historyId) > BigInt(b.historyId)
          ? 1
          : 0,
    );
  if (!applicable.length) return base;
  let result = base;
  let incomplete = metadataPending;
  for (const change of applicable) {
    const message = result.messages.find(
      (message) => message.id === change.messageId,
    );
    if (change.type === "message-added") {
      if (!message) incomplete = true;
      continue;
    }
    if (change.type === "message-deleted") {
      const messages = result.messages.filter(
        (message) => message.id !== change.messageId,
      );
      result = { ...result, messages };
      continue;
    }
    if (!change.labelIds)
      throw new Error("Mail history returned a label change without labels.");
    if (!message) {
      incomplete = true;
      continue;
    }
    const labelIds = change.labelIds;
    if (change.type === "message-labels") {
      result = {
        ...result,
        messages: result.messages.map((current) =>
          current.id === message.id ? { ...current, labelIds } : current,
        ),
      };
    } else {
      const labels = new Set(message.labelIds);
      for (const label of change.labelIds) {
        if (change.type === "labels-added") labels.add(label);
        else labels.delete(label);
      }
      result = {
        ...result,
        messages: result.messages.map((current) =>
          current.id === message.id
            ? { ...current, labelIds: [...labels] }
            : current,
        ),
      };
    }
  }
  if (!result.messages.length)
    return incomplete
      ? {
          ...result,
          item: {
            ...result.item,
            labels: [],
            messageCount: 0,
            isUnread: false,
            isStarred: false,
          },
          inboxPageMatch: false,
        }
      : null;
  const labels = [
    ...new Set(result.messages.flatMap((message) => message.labelIds)),
  ];
  const latest = result.messages.reduce((latest, message) =>
    Date.parse(message.date) > Date.parse(latest.date) ? message : latest,
  );
  const deleted = result.messages.length !== base.messages.length;
  const participants = new Set(
    result.messages
      .flatMap((message) => [
        message.fromEmail,
        ...message.toEmails,
        ...message.ccEmails,
      ])
      .map((email) => email.toLowerCase()),
  );
  participants.delete(latest.fromEmail.toLowerCase());
  const { classification: _staleClassification, ...withoutClassification } =
    result;
  return {
    ...localThreadFromSync({
      ...withoutClassification,
      // A delta cannot supply a new message's headers. Keep its old metadata
      // version until the separately durable hydration has supplied them.
      historyId: incomplete
        ? base.historyId
        : (applicable.at(-1)?.historyId ?? base.historyId),
      item: {
        ...result.item,
        labels,
        isUnread: labels.includes("UNREAD"),
        isStarred: labels.includes("STARRED"),
        messageCount: result.messages.length,
        messageIdsByMessage: result.messages.map((message) => message.id),
        messageLabelIdsByMessage: result.messages.map(
          (message) => message.labelIds,
        ),
        ...(deleted
          ? {
              date: latest.date,
              from: latest.from,
              fromEmail: latest.fromEmail,
              snippet: "",
              senders: distinctInboxSenders(result.messages),
              participantCount: participants.size,
              toEmails: [
                ...new Set(
                  result.messages.flatMap((message) => message.toEmails),
                ),
              ],
              ccEmails: [
                ...new Set(
                  result.messages.flatMap((message) => message.ccEmails),
                ),
              ],
            }
          : {}),
      },
    }),
    inboxPageMatch: false,
  };
}

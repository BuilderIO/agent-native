import { setLabelFolderDelta } from "../../shared/gmail-outbox.js";
import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type {
  MailCacheModifier,
  MailThreadPatch,
} from "../../shared/mail-local-types.js";
import type { MailOutboxEntry } from "../hooks/use-mail-outbox.js";

// A completed change keeps its overlay: the store drops it once the change is
// settled into the cached thread, and dropping it earlier shows the pre-change
// row in between (an archived row hid, came back, then hid again).
export function localModifiersFromOutbox<
  T extends Pick<
    MailOutboxEntry,
    "clientMutationId" | "createdAt" | "operation" | "status"
  >,
>(entries: readonly T[]): MailCacheModifier[] {
  return entries.flatMap((entry, index) => {
    const operation = entry.operation;
    if (
      operation.type === "send" ||
      entry.status === "failed" ||
      entry.status === "cancelled" ||
      entry.status === "uncertain"
    )
      return [];
    let patch: MailThreadPatch;
    switch (operation.type) {
      case "archive":
        patch = { removeLabelIds: ["INBOX"] };
        break;
      case "set-unread":
        patch = operation.unread
          ? { addLabelIds: ["UNREAD"] }
          : {
              removeLabelIds: ["UNREAD"],
              ...(operation.readMessageIds !== undefined
                ? { messageIds: operation.readMessageIds }
                : {}),
            };
        break;
      case "set-starred":
        patch = operation.starred
          ? { addLabelIds: ["STARRED"] }
          : { removeLabelIds: ["STARRED"] };
        break;
      case "set-label": {
        const delta = setLabelFolderDelta(operation);
        patch = {
          ...(delta.addLabelIds.length
            ? { addLabelIds: delta.addLabelIds }
            : {}),
          ...(delta.removeLabelIds.length
            ? { removeLabelIds: delta.removeLabelIds }
            : {}),
        };
        break;
      }
      case "move-label":
        patch = {
          addLabelIds: operation.addLabelIds,
          removeLabelIds: operation.removeLabelIds,
        };
        break;
      case "snooze":
        // A completed reminder has come back: the same state its settlement writes.
        if (entry.status === "completed") {
          patch = { addLabelIds: ["INBOX"], reminder: null };
          break;
        }
        patch = {
          ...(entry.status === "scheduled" || operation.markDone === false
            ? {}
            : { removeLabelIds: ["INBOX"] }),
          reminder: {
            kind: "scheduled",
            scheduledAt: operation.until,
            ...(operation.replyRule ? { replyRule: operation.replyRule } : {}),
          },
        };
        break;
      case "unsnooze":
        patch = {
          ...(operation.moveToInbox ? { addLabelIds: ["INBOX"] } : {}),
          reminder: null,
        };
        break;
    }
    return operation.threadIds.map((threadId) => ({
      id: `${entry.clientMutationId}:${threadId}`,
      threadId,
      sequence: entry.createdAt * 1000 + index,
      patch,
      status: "queued" as const,
      attempts: 0,
      queuedAt: entry.createdAt,
      nextAttemptAt: entry.createdAt,
    }));
  });
}

// Items that never entered the local store (provider search rows) have no
// cached thread for `applyMailModifiers` to patch, so the queued changes are
// laid over the row itself.
export function overlayModifiersOnItems(
  items: readonly InboxThreadItem[],
  modifiers: readonly MailCacheModifier[],
): InboxThreadItem[] {
  if (!modifiers.length) return [...items];
  const byThread = new Map<string, MailCacheModifier[]>();
  for (const modifier of modifiers) {
    if (modifier.status === "rejected") continue;
    const group = byThread.get(modifier.threadId);
    if (group) group.push(modifier);
    else byThread.set(modifier.threadId, [modifier]);
  }
  return items.map((item) => {
    const group = byThread.get(item.threadId);
    if (!group) return item;
    let next = item;
    for (const { patch } of [...group].sort(
      (a, b) => a.sequence - b.sequence,
    )) {
      const labels = [
        ...new Set([
          ...next.labels.filter(
            (label) => !patch.removeLabelIds?.includes(label),
          ),
          ...(patch.addLabelIds ?? []),
        ]),
      ];
      const touches = (label: string) =>
        Boolean(
          patch.addLabelIds?.includes(label) ||
          patch.removeLabelIds?.includes(label),
        );
      // A write scoped to some messages cannot be placed on a row that does
      // not carry message ids, so those rows keep their per-message labels.
      const perMessage = next.messageLabelIdsByMessage;
      next = {
        ...next,
        labels,
        ...(perMessage && !patch.messageIds
          ? {
              messageLabelIdsByMessage: perMessage.map((messageLabels) =>
                messageLabels === null
                  ? null
                  : [
                      ...new Set([
                        ...messageLabels.filter(
                          (label) => !patch.removeLabelIds?.includes(label),
                        ),
                        ...(patch.addLabelIds ?? []),
                      ]),
                    ],
              ),
            }
          : {}),
        ...(touches("UNREAD") ? { isUnread: labels.includes("UNREAD") } : {}),
        ...(touches("STARRED")
          ? { isStarred: labels.includes("STARRED") }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(patch, "reminder")
          ? {
              reminder: patch.reminder,
              reminderAt:
                patch.reminder?.kind === "scheduled"
                  ? patch.reminder.scheduledAt
                  : null,
            }
          : {}),
      };
    }
    return next;
  });
}

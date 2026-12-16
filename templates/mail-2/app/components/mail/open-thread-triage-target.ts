import type { ConversationTriageShortcut } from "./mail-workflow-keyboard";
import type { InboxThreadItem } from "./types";

export type OpenThreadTriageTarget =
  | { kind: "open"; item: InboxThreadItem }
  | { kind: "pending"; threadId: string }
  | { kind: "list" };

// An open conversation owns its triage keys even before its metadata row has
// resolved; "pending" must never fall through to the list cursor or be dropped.
// `browserThreadId` is the thread named by the location the reader is already
// showing, which can lead the deferred route state while a row opens.
export function resolveOpenThreadTriageTarget({
  threadId,
  browserThreadId,
  selectedItem,
}: {
  threadId: string | null;
  browserThreadId?: string | null | undefined;
  selectedItem: InboxThreadItem | null;
}): OpenThreadTriageTarget {
  const openThreadId = browserThreadId ?? threadId;
  if (!openThreadId) return { kind: "list" };
  if (selectedItem?.threadId === openThreadId)
    return { kind: "open", item: selectedItem };
  return { kind: "pending", threadId: openThreadId };
}

export type PendingOpenThreadPlan =
  | { kind: "replay-star" }
  | {
      kind: "write";
      patch: { isArchived: boolean } | { isUnread: true };
      closeReader: boolean;
    }
  | { kind: "hold" };

// Keys that need nothing from the unresolved metadata act on the open thread's
// id. The rest hold: they must not run against whatever the list cursor is on.
export function planPendingOpenThreadShortcut(
  shortcut: ConversationTriageShortcut,
): PendingOpenThreadPlan {
  switch (shortcut) {
    case "toggle-star":
      return { kind: "replay-star" };
    case "mark-done":
      return { kind: "write", patch: { isArchived: true }, closeReader: false };
    case "mark-not-done":
      return {
        kind: "write",
        patch: { isArchived: false },
        closeReader: false,
      };
    case "toggle-unread":
      return { kind: "write", patch: { isUnread: true }, closeReader: true };
    default:
      return { kind: "hold" };
  }
}

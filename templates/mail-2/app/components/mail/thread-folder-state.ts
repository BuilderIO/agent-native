import type { InboxThreadItem } from "./types";

export type ThreadFolderLabelId = "TRASH" | "SPAM" | "MUTE";

type ThreadFolderStateThread = Pick<
  InboxThreadItem,
  "labels" | "messageCount" | "messageLabelIdsByMessage"
>;

export function threadInFolder(
  thread: ThreadFolderStateThread,
  labelId: ThreadFolderLabelId,
  folderId?: string | null,
): boolean {
  const labeled = thread.labels.includes(labelId);
  if (labelId === "MUTE") return labeled;
  if (folderId === labelId.toLowerCase() && labeled) return true;

  // Thread labels are a union; only complete per-message metadata can establish
  // whole-thread membership outside the folder being viewed.
  const perMessage = thread.messageLabelIdsByMessage;
  if (!Array.isArray(perMessage) || perMessage.length === 0) return labeled;
  return (
    perMessage.length === thread.messageCount &&
    perMessage.every(
      (labels) => Array.isArray(labels) && labels.includes(labelId),
    )
  );
}

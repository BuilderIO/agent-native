export type RailBackTarget = "compose" | "history" | "thread" | "inbox";

/** What the left rail's Back area does, or null when it has nowhere to go. */
export function railBackTarget({
  composeOpen,
  composeInThread,
  draftOpenInThread = false,
  canMoveBackStack,
  threadId,
  folderId,
}: {
  composeOpen: boolean;
  composeInThread: boolean;
  draftOpenInThread?: boolean;
  canMoveBackStack: boolean;
  threadId: string | null | undefined;
  folderId: string | null | undefined;
}): RailBackTarget | null {
  if (composeOpen && !composeInThread && !draftOpenInThread) return "compose";
  if (threadId && composeOpen) return "thread";
  if (canMoveBackStack) return "history";
  if (threadId) return "thread";
  if (folderId && folderId !== "inbox") return "inbox";
  return null;
}

export function composerLeavesWithThread({
  composeOpen,
  composeMode,
  draftOpenInThread,
}: {
  composeOpen: boolean;
  composeMode: string;
  draftOpenInThread: boolean;
}): boolean {
  return composeOpen && (composeMode !== "new" || draftOpenInThread);
}

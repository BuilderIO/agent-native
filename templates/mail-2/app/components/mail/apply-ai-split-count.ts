import type { InboxSplit } from "./types";

export interface AiSplitCountSource {
  active: boolean;
  items: readonly { isUnread: boolean }[];
  initialLoading: boolean;
  streaming: boolean;
}

export function applyAiSplitStreamCount<T extends InboxSplit>(
  splits: readonly T[],
  activeSplitId: string,
  stream: AiSplitCountSource | null | undefined,
  persistedCounts: Readonly<
    Record<string, { total: number; complete: boolean }>
  > = {},
): T[] {
  return splits.map((split) => {
    if (!stream?.active || split.id !== activeSplitId) {
      const count = persistedCounts[split.id];
      if (!count) return split;
      return {
        ...split,
        ...count,
        ...(typeof split.unread === "number"
          ? { unread: Math.min(split.unread, count.total) }
          : {}),
      };
    }
    const total = stream.items.length;
    const unread = stream.items.filter((item) => item.isUnread).length;
    const complete = !stream.initialLoading && !stream.streaming;
    return { ...split, total, unread, complete };
  });
}

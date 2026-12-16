interface CountedSplit {
  id: string;
  total?: number | undefined;
  unread?: number | undefined;
  complete?: boolean | undefined;
  hasMore?: boolean | undefined;
  capped?: boolean | undefined;
}

export interface ServerSplitCount {
  id: string;
  total: number;
  unread: number;
  complete: boolean;
  hasMore?: boolean;
  capped?: boolean;
}

export function applyServerSplitCounts<T extends CountedSplit>(
  splits: readonly T[],
  serverCounts: readonly ServerSplitCount[] | undefined,
  localDeltas?: ReadonlyMap<string, number> | undefined,
): T[] {
  if (!serverCounts?.length) return [...splits];
  return splits.map((split) => {
    const server = serverCounts.find((count) => count.id === split.id);
    if (!server || split.complete === true) return split;
    const adjustedTotal = Math.max(
      0,
      server.total + (localDeltas?.get(split.id) ?? 0),
    );
    if (adjustedTotal < (split.total ?? 0)) return split;
    const { hasMore: localHasMore, ...base } = split;
    return {
      ...base,
      total: adjustedTotal,
      unread: server.unread,
      complete: server.complete,
      ...(server.hasMore || (!server.complete && localHasMore)
        ? { hasMore: true }
        : {}),
      ...(server.capped ? { capped: true } : {}),
    } as T;
  });
}

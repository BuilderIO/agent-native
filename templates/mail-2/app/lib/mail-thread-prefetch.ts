import { useEffect, useMemo, useRef } from "react";

export interface ThreadBodyPrefetcher {
  prefetchBodiesFirst(threadIds: readonly string[]): void;
}

export const NEIGHBOUR_BODIES_AHEAD = 3;
export const NEIGHBOUR_BODIES_BEHIND = 2;
export const HOVER_PREFETCH_DELAY_MS = 100;

export function threadBodyNeighbours(
  threadIds: readonly string[],
  focusedThreadId: string | null | undefined,
  ahead = NEIGHBOUR_BODIES_AHEAD,
  behind = NEIGHBOUR_BODIES_BEHIND,
): string[] {
  if (!focusedThreadId) return threadIds.slice(0, ahead);
  const index = threadIds.indexOf(focusedThreadId);
  if (index < 0) return [focusedThreadId];
  const ordered = [focusedThreadId];
  for (let step = 1; step <= Math.max(ahead, behind); step++) {
    if (step <= ahead && index + step < threadIds.length)
      ordered.push(threadIds[index + step]!);
    if (step <= behind && index - step >= 0)
      ordered.push(threadIds[index - step]!);
  }
  return ordered;
}

export function prefetchThreadBodies(
  prefetcher: ThreadBodyPrefetcher | null | undefined,
  threadIds: readonly string[],
): void {
  if (!prefetcher || !threadIds.length) return;
  prefetcher.prefetchBodiesFirst(threadIds);
}

export function useNeighbourBodyPrefetch(
  prefetcher: ThreadBodyPrefetcher | null | undefined,
  items: readonly { threadId: string }[],
  focusedThreadId: string | null | undefined,
  readerOpen = false,
): void {
  const warmedStoreRef = useRef<ThreadBodyPrefetcher | null>(null);
  const neighbours = useMemo(
    () =>
      threadBodyNeighbours(
        items.map((item) => item.threadId),
        focusedThreadId,
        readerOpen ? 1 : NEIGHBOUR_BODIES_AHEAD,
        readerOpen ? 1 : NEIGHBOUR_BODIES_BEHIND,
      ).join("\n"),
    [items, focusedThreadId, readerOpen],
  );
  useEffect(() => {
    if (!neighbours || !prefetcher) return;
    if (warmedStoreRef.current !== prefetcher || !focusedThreadId) {
      warmedStoreRef.current = prefetcher;
      prefetchThreadBodies(prefetcher, neighbours.split("\n"));
      return;
    }
    const timer = setTimeout(
      () => prefetchThreadBodies(prefetcher, neighbours.split("\n")),
      HOVER_PREFETCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [prefetcher, neighbours, focusedThreadId]);
}

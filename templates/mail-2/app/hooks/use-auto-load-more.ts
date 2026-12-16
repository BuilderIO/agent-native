import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type UIEvent,
} from "react";

/** Keep at least this much scrollable runway below the last loaded row. */
export const LOAD_AHEAD_PX = 300;
export const MAX_EMPTY_AUTO_LOADS = 20;

/**
 * Loads the next page without a button: on scroll near the bottom, and
 * whenever the loaded rows don't fill the viewport (a short list never fires a
 * scroll event). `scopeKey` is the list identity; `itemCount` is the loaded row
 * count. A page that adds no rows counts toward a cap so a `hasMore` that never
 * clears can't loop.
 */
export function useAutoLoadMore({
  listRef,
  canLoad,
  isLoadingMore,
  itemCount,
  scopeKey,
  onLoadMore,
  requireScrolled = false,
  fillAheadPx = LOAD_AHEAD_PX,
}: {
  listRef: RefObject<HTMLElement | null>;
  canLoad: boolean;
  isLoadingMore: boolean;
  itemCount: number;
  scopeKey: string;
  onLoadMore: (() => void) | undefined;
  /** Ignore scroll events at the top, so resetting scroll never paginates. */
  requireScrolled?: boolean;
  /** Additional runway required for automatic viewport filling. */
  fillAheadPx?: number;
}) {
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;
  const attempts = useRef({ scopeKey: "", itemCount: -1, empty: 0 });
  const fillKey = `${scopeKey}\u0000${itemCount}`;
  const [exhaustedKey, setExhaustedKey] = useState<string | null>(null);

  const fillViewport = useCallback(() => {
    const list = listRef.current;
    if (!list || !onLoadMoreRef.current) return;
    const height = list.clientHeight;
    if (height === 0) return;
    // Only an under-filled list reaches the empty-load cap: a list with enough
    // runway returns here. So the cap below is a fill budget, not a stall guard
    // for a list that is already full.
    if (list.scrollHeight > height && list.scrollHeight - height >= fillAheadPx)
      return;
    const state = attempts.current;
    if (state.scopeKey !== scopeKey) {
      state.scopeKey = scopeKey;
      state.itemCount = -1;
      state.empty = 0;
    }
    if (state.itemCount === itemCount) {
      if (state.empty >= MAX_EMPTY_AUTO_LOADS) {
        setExhaustedKey(fillKey);
        return;
      }
      state.empty += 1;
    } else {
      state.itemCount = itemCount;
      state.empty = 0;
    }
    onLoadMoreRef.current();
  }, [fillAheadPx, fillKey, itemCount, listRef, scopeKey]);

  const active = canLoad && !isLoadingMore;
  useEffect(() => {
    if (active) fillViewport();
  }, [active, fillViewport]);

  useEffect(() => {
    const list = listRef.current;
    if (!active || !list || typeof ResizeObserver === "undefined") return;
    const initialHeight = list.clientHeight;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        if (list.clientHeight === initialHeight) return;
      }
      fillViewport();
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [active, fillViewport, listRef]);

  const onScroll = useCallback(
    (event: UIEvent<HTMLElement>) => {
      const element = event.currentTarget;
      if (
        canLoad &&
        !isLoadingMore &&
        element.clientHeight > 0 &&
        (!requireScrolled || element.scrollTop > 0) &&
        element.scrollHeight - element.scrollTop - element.clientHeight <
          LOAD_AHEAD_PX
      )
        onLoadMoreRef.current?.();
    },
    [canLoad, isLoadingMore, requireScrolled],
  );
  return { onScroll, exhausted: canLoad && exhaustedKey === fillKey };
}

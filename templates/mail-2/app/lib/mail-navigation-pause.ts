import type { MailLocalSnapshot } from "./mail-local-store.js";

let pauseUntil = 0;

const CACHED_SPLIT_PAINT_MIN_ROWS = 15;

export function prioritizeCachedSplitPaint(
  store:
    | {
        getSnapshot: () => Pick<
          MailLocalSnapshot,
          "lists" | "progress" | "splits"
        >;
        pauseBackgroundForPaint: () => void;
      }
    | null
    | undefined,
  splitId: string,
): void {
  if (!store) return;
  const { lists, progress, splits } = store.getSnapshot();
  const rows = lists.get(splitId)?.length ?? 0;
  const complete =
    splitId === "inbox"
      ? progress.get(splitId)?.complete === true
      : splits.some((split) => split.id === splitId && split.complete);
  if (rows >= CACHED_SPLIT_PAINT_MIN_ROWS || complete)
    store.pauseBackgroundForPaint();
}

export function pauseMailNavigationReads(durationMs: number): void {
  pauseUntil = Math.max(pauseUntil, Date.now() + durationMs);
}

export async function waitForMailNavigationReads(
  signal: AbortSignal,
): Promise<void> {
  while (true) {
    if (signal.aborted)
      throw new DOMException("Navigation read aborted.", "AbortError");
    const delay = pauseUntil - Date.now();
    if (delay <= 0) return;
    await new Promise<void>((resolve, reject) => {
      const abort = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        reject(new DOMException("Navigation read aborted.", "AbortError"));
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, delay);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
    });
  }
}

// @effect-diagnostics nodeBuiltinImport:off -- A Node timer can be refreshed without allocating a timer per chunk.
import { setTimeout, clearTimeout } from "node:timers";

export async function withDownloadProgress<T>(
  parent: AbortSignal | undefined,
  download: (signal: AbortSignal, progress: () => void) => Promise<T>,
): Promise<T> {
  parent?.throwIfAborted();
  const idle = new AbortController();
  const signal = parent ? AbortSignal.any([parent, idle.signal]) : idle.signal;
  const timer = setTimeout(() => idle.abort(), 300_000);
  try {
    return await download(signal, () => timer.refresh());
  } catch (error) {
    parent?.throwIfAborted();
    if (idle.signal.aborted)
      throw new Error(
        "Download stalled for five minutes. Check your connection and try again.",
        { cause: error },
      );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

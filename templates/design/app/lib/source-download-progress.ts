import { useSyncExternalStore } from "react";

const TRACK_MIN_ENCODED_BYTES = 32 * 1024;

const MAX_TRACKED = 16;
const loadedByFile = new Map<string, number>();
const listeners = new Set<() => void>();
let snapshot: ReadonlyMap<string, number> = new Map();

function publish() {
  snapshot = new Map(loadedByFile);
  for (const listener of listeners) listener();
}

export function trackSourceDownload(fileId: string, response: Response): void {
  const announced = Number(response.headers.get("content-length"));
  if (announced > 0 && announced < TRACK_MIN_ENCODED_BYTES) return;
  const body = response.clone().body;
  if (!body) return;
  const reader = body.getReader();
  let loaded = 0;
  void (async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        loaded += value.byteLength;
        loadedByFile.set(fileId, loaded);
        publish();
      }
    } catch {
      // coercion-ok: this copy only counts bytes; the read itself reports a failed transfer.
    } finally {
      while (loadedByFile.size > MAX_TRACKED) {
        const oldest = loadedByFile.keys().next().value;
        if (oldest === undefined || oldest === fileId) break;
        loadedByFile.delete(oldest);
      }
      publish();
    }
  })();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSourceDownloadFraction(
  fileId: string | undefined,
  expectedBytes: number | null | undefined,
): number | undefined {
  const loaded = useSyncExternalStore(
    subscribe,
    () => (fileId === undefined ? undefined : snapshot.get(fileId)),
    () => undefined,
  );
  if (loaded === undefined || !expectedBytes) return undefined;
  return Math.min(loaded / expectedBytes, 0.98);
}

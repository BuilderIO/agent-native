import { useEffect } from "react";

let loadingThreadReading: Promise<unknown> | undefined;

export function preloadMailThreadReading() {
  loadingThreadReading ??= import("./MailThreadSummary").catch((error) => {
    loadingThreadReading = undefined;
    throw error;
  });
  return loadingThreadReading;
}

export function useMailThreadPrefetch(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    void preloadMailThreadReading().catch(() => {});
  }, [ready]);
}

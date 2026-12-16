import { useEffect, useRef } from "react";

import {
  requeueSampleTriage,
  takeQueuedSampleTriage,
  type SampleTriageVariables,
} from "./sample-triage-offline";

export const SAMPLE_TRIAGE_RETRY_DELAY_MS = 30_000;

export function useSampleTriageQueueFlush({
  online,
  send,
  onQueueUnavailable,
  onSyncFailed,
  onSyncSucceeded,
}: {
  online: boolean;
  send: (entry: SampleTriageVariables) => Promise<unknown>;
  onQueueUnavailable: () => void;
  onSyncFailed: () => void;
  onSyncSucceeded: () => void;
}): void {
  const sendRef = useRef(send);
  sendRef.current = send;
  const onQueueUnavailableRef = useRef(onQueueUnavailable);
  onQueueUnavailableRef.current = onQueueUnavailable;
  const onSyncFailedRef = useRef(onSyncFailed);
  onSyncFailedRef.current = onSyncFailed;
  const onSyncSucceededRef = useRef(onSyncSucceeded);
  onSyncSucceededRef.current = onSyncSucceeded;
  const flushedRef = useRef(false);
  useEffect(() => {
    if (!online) {
      flushedRef.current = false;
      return;
    }
    if (flushedRef.current) return;
    flushedRef.current = true;
    let cancelled = false;
    let lostWrite = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = async () => {
      const queued = takeQueuedSampleTriage();
      if (queued.status === "unreadable") {
        onQueueUnavailableRef.current();
        return;
      }
      if (queued.status !== "ready" || queued.entries.length === 0) return;
      let failed = false;
      for (const entry of queued.entries) {
        try {
          await sendRef.current(entry);
        } catch {
          failed = true;
          if (requeueSampleTriage(entry) === "unavailable") {
            lostWrite = true;
            onQueueUnavailableRef.current();
          }
        }
      }
      if (cancelled) return;
      if (!failed) {
        onSyncSucceededRef.current();
        return;
      }
      if (!lostWrite) onSyncFailedRef.current();
      flushedRef.current = false;
      timer = setTimeout(() => {
        flushedRef.current = true;
        void flush();
      }, SAMPLE_TRIAGE_RETRY_DELAY_MS);
    };
    void flush();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [online]);
}

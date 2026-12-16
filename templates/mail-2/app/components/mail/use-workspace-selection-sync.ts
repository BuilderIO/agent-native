import { useSession } from "@agent-native/core/client/use-session";
import { useCallback, useEffect, useReducer, useRef } from "react";

import { withInvariants } from "../../lib/dev-invariants";
import { writeMailAppState } from "../../lib/mail-app-state";
import { TAB_ID } from "../../lib/tab-id";
import {
  getMailSelectionSyncStatus,
  INITIAL_MAIL_SELECTION_SYNC_STATE,
  mailSelectionSyncInvariants,
  mailSelectionSyncReducer,
} from "./mail-thread-selection-sync";

const checkedMailSelectionSyncReducer = withInvariants(
  "mailSelectionSync",
  mailSelectionSyncReducer,
  mailSelectionSyncInvariants,
);

const MAIL_SELECTION_SYNC_TIMEOUT_MS = 15_000;

export function useWorkspaceSelectionSync(
  selectedMailThreadId: string | null,
  source?: "gmail" | "sample",
  deferMs = 0,
  openThreadId?: string | null,
  focusedMessageId?: string | null,
) {
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );
  const [mailSelectionSync, dispatchMailSelectionSync] = useReducer(
    checkedMailSelectionSyncReducer,
    INITIAL_MAIL_SELECTION_SYNC_STATE,
  );
  const mailSelectionSyncRef = useRef(mailSelectionSync);
  mailSelectionSyncRef.current = mailSelectionSync;
  const inFlightWrite = useRef<{
    key: string;
    promise: Promise<boolean>;
  } | null>(null);
  const lastWrittenKey = useRef<string | null>(null);
  const sessionReady = useSession().status === "authenticated";
  const mailSelectionSyncStatus = getMailSelectionSyncStatus(
    mailSelectionSync,
    selectedMailThreadId,
  );
  const syncMailSelectionState = useCallback(
    (threadId: string | null, openThreadIdOverride?: string | null) => {
      const resolvedOpenThreadId =
        openThreadIdOverride === undefined
          ? openThreadId
          : openThreadIdOverride;
      const includeOpenThreadId =
        openThreadIdOverride !== undefined || openThreadId !== undefined;
      const key = JSON.stringify([
        threadId,
        focusedMessageId ?? null,
        resolvedOpenThreadId,
        source ?? null,
      ]);
      const inFlight = inFlightWrite.current;
      if (inFlight?.key === key) return inFlight.promise;
      if (lastWrittenKey.current === key) return Promise.resolve(true);
      lastWrittenKey.current = null;
      const requestGeneration = ++generation.current;
      // Opening or focusing a message inside a thread that is already synced as
      // selected must not revert selection status back to "pending", or the
      // open thread body flashes back to a skeleton and stalls agent reply
      // composers waiting on threadMessages.
      const alreadyReady =
        threadId !== null &&
        mailSelectionSyncRef.current.threadId === threadId &&
        mailSelectionSyncRef.current.status === "ready";
      // Leaving a ready thread must invalidate its acknowledgement immediately.
      // Otherwise a quick return can admit reads while another write is pending.
      const beginDeferred =
        mailSelectionSyncRef.current.status === "idle" || alreadyReady;
      if (!beginDeferred)
        dispatchMailSelectionSync({ type: "begin", threadId });
      let timer: ReturnType<typeof setTimeout> | undefined;
      // The write has no transport timeout; without one a stalled request leaves the opened thread
      // on its loading state forever instead of the error with Try again.
      const controller = new AbortController();
      const deadline = new Promise<false>((resolve) => {
        timer = setTimeout(() => {
          controller.abort();
          resolve(false);
        }, MAIL_SELECTION_SYNC_TIMEOUT_MS);
      });
      const mutation = Promise.race([
        writeMailAppState(
          "mail-selection",
          {
            selectedThreadId: threadId,
            selectedMessageIds: focusedMessageId ? [focusedMessageId] : [],
            ...(includeOpenThreadId
              ? { openThreadId: resolvedOpenThreadId }
              : {}),
            ...(source ? { source } : {}),
          },
          { requestSource: TAB_ID, signal: controller.signal },
        ).then(() => true),
        deadline,
      ])
        .finally(() => clearTimeout(timer))
        .then((written) => {
          if (requestGeneration !== generation.current) return false;
          if (!written) {
            if (!alreadyReady) {
              if (beginDeferred)
                dispatchMailSelectionSync({ type: "begin", threadId });
              dispatchMailSelectionSync({ type: "fail", threadId });
            }
            return false;
          }
          lastWrittenKey.current = key;
          if (!alreadyReady) {
            if (beginDeferred)
              dispatchMailSelectionSync({ type: "begin", threadId });
            dispatchMailSelectionSync({ type: "succeed", threadId });
          }
          return true;
        })
        .catch((error) => {
          if (requestGeneration !== generation.current) return false;
          // A write that fails because the device is offline is the expected
          // outcome, not a fault worth a console error.
          if (navigator.onLine)
            console.error("Failed to sync Mail selection state.", error);
          if (!alreadyReady) {
            if (beginDeferred)
              dispatchMailSelectionSync({ type: "begin", threadId });
            dispatchMailSelectionSync({ type: "fail", threadId });
          }
          return false;
        });
      inFlightWrite.current = { key, promise: mutation };
      void mutation.then(
        () => {
          if (inFlightWrite.current?.promise === mutation)
            inFlightWrite.current = null;
        },
        () => {
          if (inFlightWrite.current?.promise === mutation)
            inFlightWrite.current = null;
        },
      );
      return mutation;
    },
    [focusedMessageId, openThreadId, source],
  );
  const deferRef = useRef(deferMs);
  const deferred = useRef<{ threadId: string; timer: number } | null>(null);
  const previousOpenThreadIdRef = useRef(openThreadId);
  useEffect(() => {
    deferRef.current = deferMs;
  }, [deferMs]);
  useEffect(() => {
    if (!sessionReady) return;
    const closedOpenConversation =
      typeof previousOpenThreadIdRef.current === "string" &&
      previousOpenThreadIdRef.current.length > 0 &&
      openThreadId === null;
    previousOpenThreadIdRef.current = openThreadId;
    if (selectedMailThreadId) {
      if (deferRef.current <= 0 || closedOpenConversation) {
        void syncMailSelectionState(selectedMailThreadId);
        return;
      }
      const timer = window.setTimeout(() => {
        deferred.current = null;
        void syncMailSelectionState(selectedMailThreadId);
      }, deferRef.current);
      deferred.current = { threadId: selectedMailThreadId, timer };
      return () => {
        window.clearTimeout(timer);
        deferred.current = null;
      };
    }
    if (closedOpenConversation) {
      void syncMailSelectionState(null);
      return;
    }
    const timer = window.setTimeout(() => syncMailSelectionState(null), 1_250);
    return () => window.clearTimeout(timer);
  }, [
    openThreadId,
    selectedMailThreadId,
    sessionReady,
    syncMailSelectionState,
  ]);
  useEffect(() => {
    if (!sessionReady) return;
    const pending = deferred.current;
    if (deferMs > 0 || !pending) return;
    window.clearTimeout(pending.timer);
    deferred.current = null;
    void syncMailSelectionState(pending.threadId);
  }, [deferMs, sessionReady, syncMailSelectionState]);
  return { mailSelectionSync, mailSelectionSyncStatus, syncMailSelectionState };
}

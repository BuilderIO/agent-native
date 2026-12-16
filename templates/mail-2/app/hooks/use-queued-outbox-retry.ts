import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import { useEffect } from "react";

import {
  callAction,
  callInteractiveMailAction,
} from "../lib/mail-action-hooks";
import { hasPageBeenActive } from "../lib/page-activation";

/** The most often one mailbox asks the server to retry its queued changes. */
export const QUEUED_OUTBOX_RETRY_PACE_MS = 60_000;

type QueuedOperation = {
  kind: string;
  status: string;
  nextAttemptAt: number;
  claimExpiresAt: number | null;
};

/**
 * Lands the person's own queued Gmail changes (archive, mark read, labels)
 * that the browser no longer tracks. The server cannot retry them in the
 * background under the foreground-only Gmail pause, so while the workspace is
 * open this asks for a foreground flush once the earliest retry time has
 * passed. It reads queue metadata from SQL only, sets a timer only while a
 * change is queued, and flushes at most once per pace interval. The first
 * flush waits for the person to interact with the page: a load alone, or a
 * read-only visit, never writes to Gmail.
 */
export function useQueuedOutboxRetry({
  accountEmail,
  enabled,
}: {
  accountEmail: string | undefined;
  enabled: boolean;
}): void {
  useEffect(() => {
    if (!enabled || !accountEmail) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastFlushAt = Number.NEGATIVE_INFINITY;
    let interacted = hasPageBeenActive();
    let waitingForInteraction = false;
    const onInteraction = () => {
      interacted = true;
      window.removeEventListener("pointerdown", onInteraction, true);
      window.removeEventListener("keydown", onInteraction, true);
      if (!waitingForInteraction) return;
      waitingForInteraction = false;
      void flush();
    };
    if (!interacted) {
      window.addEventListener("pointerdown", onInteraction, true);
      window.addEventListener("keydown", onInteraction, true);
    }

    const schedule = async () => {
      clearTimeout(timer);
      timer = undefined;
      if (isSurfaceHidden()) return;
      let operations: QueuedOperation[];
      try {
        const result = await callAction(
          "list-mail-outbox-operations",
          { accountEmail },
          { method: "GET" },
        );
        operations = result.operations;
      } catch {
        if (!cancelled && !isSurfaceHidden())
          timer = setTimeout(
            () => void schedule(),
            QUEUED_OUTBOX_RETRY_PACE_MS,
          );
        return;
      }
      if (cancelled || isSurfaceHidden()) return;
      const now = Date.now();
      const waiting = operations.filter(
        (item) =>
          item.kind !== "send" &&
          (item.status === "queued" ||
            (item.status === "processing" &&
              (item.claimExpiresAt ?? 0) <= now)),
      );
      if (waiting.length === 0) return;
      const earliest = Math.min(...waiting.map((item) => item.nextAttemptAt));
      const at = Math.max(earliest, lastFlushAt + QUEUED_OUTBOX_RETRY_PACE_MS);
      timer = setTimeout(() => void flush(), Math.max(0, at - Date.now()));
    };

    const flush = async () => {
      if (cancelled) return;
      if (isSurfaceHidden()) return; // resumed by the visibility listener
      if (!interacted) {
        waitingForInteraction = true;
        return;
      }
      lastFlushAt = Date.now();
      try {
        await callInteractiveMailAction("flush-gmail-outbox", { accountEmail });
      } catch {
        // A refusal (pause, rate limit) keeps the rows queued; the next
        // check waits out the pace interval.
      }
      if (!cancelled) await schedule();
    };

    const onVisibilityChange = () => {
      if (isSurfaceHidden()) {
        clearTimeout(timer);
        timer = undefined;
        return;
      }
      void schedule();
    };
    const unsubscribeVisibility =
      typeof addSurfaceVisibilityListener === "function"
        ? addSurfaceVisibilityListener(onVisibilityChange)
        : () => {};
    void schedule();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribeVisibility();
      window.removeEventListener("pointerdown", onInteraction, true);
      window.removeEventListener("keydown", onInteraction, true);
    };
  }, [accountEmail, enabled]);
}

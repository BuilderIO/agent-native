import { IconX } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { cn } from "../../lib/utils";
import { useWorkspaceOnlineStatus } from "../mail/use-workspace-online-status";
import { handlePendingSendShortcut } from "../shortcuts/pending-send-shortcut";
import { Button } from "../ui/button";

export const UNDO_SEND_WINDOW_MS = 10_000;

export function createUndoSendDeadline(now = Date.now()): number {
  return now + UNDO_SEND_WINDOW_MS;
}

export function isUndoSendAvailable(
  deadline: number,
  now = Date.now(),
): boolean {
  return now < deadline;
}

type UndoSendShortcutEvent = Pick<
  KeyboardEvent,
  | "key"
  | "defaultPrevented"
  | "repeat"
  | "isComposing"
  | "metaKey"
  | "ctrlKey"
  | "shiftKey"
  | "altKey"
  | "target"
>;

export function isUndoSendShortcut(event: UndoSendShortcutEvent): boolean {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.key.toLowerCase() !== "z"
  ) {
    return false;
  }

  const target = event.target;
  if (!(target instanceof Element)) return true;

  return !(
    target.matches("input, textarea, select, [role='textbox']") ||
    target.closest("[contenteditable]:not([contenteditable='false'])")
  );
}

export interface UndoSendNoticeProps {
  messageLabel: string;
  /** Shown instead of messageLabel while the device is offline. */
  offlineMessageLabel?: string;
  undoLabel: string;
  undoingLabel: string;
  undoFailedLabel: string;
  dismissLabel?: string;
  /** Title of the alert shown when the undo request fails. */
  undoFailedTitle?: string;
  okLabel?: string;
  /** Confirmation reported through onNotice once an undo succeeds. */
  undoneLabel?: string;
  /** Confirmation reported through onNotice when the send is sped up. */
  acceleratedLabel?: string;
  onNotice?: (notice: string) => void;
  onUndo: () => void | Promise<void>;
  onUndoError?: (error: unknown) => void;
  onExpire?: () => void;
  isOnline?: boolean;
  isScheduled?: boolean;
  undoIntroductionComplete?: boolean;
  className?: string;
  /** Continues a window that began earlier, such as one held across a composer close. */
  deadline?: number;
}

type NoticeStatus = "active" | "undoing" | "failed" | "undone" | "expired";

export function UndoSendNotice({
  messageLabel,
  offlineMessageLabel,
  undoLabel,
  undoingLabel,
  undoFailedLabel,
  dismissLabel,
  undoFailedTitle,
  okLabel,
  undoneLabel,
  acceleratedLabel,
  onNotice,
  onUndo,
  onUndoError,
  onExpire,
  isOnline,
  isScheduled = false,
  undoIntroductionComplete = true,
  className,
  deadline: initialDeadline,
}: UndoSendNoticeProps) {
  const deviceOnline = useWorkspaceOnlineStatus();
  const online = isOnline ?? deviceOnline;
  const [deadline, setDeadline] = useState(
    () => initialDeadline ?? createUndoSendDeadline(),
  );
  const [status, setStatus] = useState<NoticeStatus>("active");
  const [dismissed, setDismissed] = useState(false);
  const activeRef = useRef(true);
  const extendedRef = useRef(false);
  const undoingRef = useRef(false);
  const callbacksRef = useRef({
    onUndo,
    onUndoError,
    onExpire,
    onNotice,
  });
  callbacksRef.current = { onUndo, onUndoError, onExpire, onNotice };

  const expire = useCallback(() => {
    if (!activeRef.current || undoingRef.current) return;
    activeRef.current = false;
    setStatus("expired");
    callbacksRef.current.onExpire?.();
  }, []);

  const requestUndo = useCallback((): boolean => {
    if (!activeRef.current || undoingRef.current) return false;
    if (!isUndoSendAvailable(deadline)) {
      expire();
      return false;
    }

    undoingRef.current = true;
    setStatus("undoing");
    void Promise.resolve()
      .then(() => callbacksRef.current.onUndo())
      .then(
        () => {
          if (!activeRef.current) return;
          activeRef.current = false;
          setStatus("undone");
          if (undoneLabel) callbacksRef.current.onNotice?.(undoneLabel);
        },
        (error: unknown) => {
          undoingRef.current = false;
          if (!activeRef.current) return;
          if (!isUndoSendAvailable(deadline)) {
            expire();
            return;
          }
          setStatus("failed");
          callbacksRef.current.onUndoError?.(error);
        },
      );
    return true;
  }, [deadline, expire, undoneLabel]);

  useEffect(() => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      expire();
      return;
    }

    const timeout = window.setTimeout(expire, remaining);
    return () => window.clearTimeout(timeout);
  }, [deadline, expire]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent, info: KeyDispatchInfo) {
      if (dismissed || info.overlayOpen) return;
      if (
        handlePendingSendShortcut(
          event,
          {
            hasPendingSend:
              activeRef.current &&
              !undoingRef.current &&
              isUndoSendAvailable(deadline),
            isOnline: online,
            isScheduled,
            undoIntroductionComplete,
          },
          () => {
            if (acceleratedLabel)
              callbacksRef.current.onNotice?.(acceleratedLabel);
            expire();
          },
        )
      ) {
        return;
      }

      if (!isUndoSendShortcut(event) || !isUndoSendAvailable(deadline)) {
        if (activeRef.current && !isUndoSendAvailable(deadline)) expire();
        return;
      }

      if (requestUndo()) event.preventDefault();
    }

    return registerKeyHandler(handleKeyDown);
  }, [
    deadline,
    dismissed,
    expire,
    online,
    isScheduled,
    acceleratedLabel,
    requestUndo,
    undoIntroductionComplete,
  ]);

  if (dismissed || status === "undone" || status === "expired") return null;

  if (status === "failed") {
    return (
      <div
        aria-atomic="true"
        data-floating-window
        className={cn(
          "flex flex-col gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-md",
          className,
        )}
        role="alert"
      >
        {undoFailedTitle ? (
          <span className="font-medium">{undoFailedTitle}</span>
        ) : null}
        <span>{undoFailedLabel}</span>
        <Button
          className="self-end"
          size="sm"
          type="button"
          variant="ghost"
          onClick={expire}
        >
          {okLabel ?? undoLabel}
        </Button>
      </div>
    );
  }

  return (
    <div
      aria-atomic="true"
      aria-live="polite"
      data-floating-window
      onMouseMove={() => {
        const now = Date.now();
        if (
          !activeRef.current ||
          undoingRef.current ||
          isScheduled ||
          extendedRef.current
        )
          return;
        extendedRef.current = true;
        setDeadline(createUndoSendDeadline(now));
      }}
      className={cn(
        "flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-md",
        className,
      )}
      role="status"
    >
      <span>
        {!online && offlineMessageLabel ? offlineMessageLabel : messageLabel}
      </span>
      <Button
        className="mail-undo-send-action shrink-0"
        disabled={status === "undoing"}
        size="sm"
        type="button"
        variant="ghost"
        onClick={() => requestUndo()}
      >
        {status === "undoing" ? undoingLabel : undoLabel}
      </Button>
      {dismissLabel ? (
        <Button
          aria-label={dismissLabel}
          className="mail-undo-send-dismiss hidden size-7 shrink-0 opacity-30 hover:opacity-50"
          disabled={status === "undoing"}
          onClick={() => setDismissed(true)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <IconX aria-hidden="true" className="size-3" />
        </Button>
      ) : null}
    </div>
  );
}

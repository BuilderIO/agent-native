import { type ReactNode, useCallback, useEffect, useRef } from "react";

import { registerKeyHandler } from "../../lib/key-dispatcher";
import { MailNotification } from "./MailNotification";

/**
 * Notifications auto-hide after eight seconds, with the timer paused while the pointer rests on the
 * notice. `ArchiveUndoNotification` carries that lifecycle for the Undo-bearing toasts; the
 * mark-done notice has no Undo, so it needs the same timer without the action.
 */
export function AutoDismissMailNotification({
  title,
  message,
  onDismiss,
  action,
  autoDismissMs = 8000,
  onUndo,
  noticeKind,
}: {
  title?: string | undefined;
  message: string;
  onDismiss: () => void;
  action?: ReactNode;
  autoDismissMs?: number;
  noticeKind?: "sent" | "discarded" | "draft-saved" | undefined;
  /** Bound to Z and Cmd/Ctrl+Z while the notice is up, like the Undo button. */
  onUndo?: (() => void) | undefined;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The owner re-renders for unrelated mail state while the notice is up, so
  // the timer must not restart on every parent render: keep the latest
  // dismiss callback in a ref and start the timer once on mount.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);
  const startTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => dismissRef.current(), autoDismissMs);
  }, [autoDismissMs]);
  useEffect(() => {
    startTimer();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [startTimer]);
  const undoRef = useRef(onUndo);
  useEffect(() => {
    undoRef.current = onUndo;
  }, [onUndo]);
  const consumedUndo = useRef(false);
  const hasUndo = onUndo !== undefined;
  const noticeVisible = useRef(true);
  const setNoticeVisible = useCallback((visible: boolean) => {
    noticeVisible.current = visible;
  }, []);
  useEffect(() => {
    if (!hasUndo) return;
    const handler = (event: KeyboardEvent, info: { overlayOpen: boolean }) => {
      const target = event.target;
      if (
        !noticeVisible.current ||
        info.overlayOpen ||
        event.defaultPrevented ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "z" ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
      )
        return;
      event.preventDefault();
      if (consumedUndo.current) return;
      consumedUndo.current = true;
      undoRef.current?.();
    };
    return registerKeyHandler(handler);
  }, [hasUndo]);
  return (
    <div
      data-auto-dismiss-notice={noticeKind}
      onMouseEnter={() => {
        if (timer.current) clearTimeout(timer.current);
      }}
      onMouseLeave={startTimer}
    >
      <MailNotification
        title={title}
        message={message}
        onDismiss={onDismiss}
        onVisibilityChange={setNoticeVisible}
        action={action}
      />
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";

import { registerKeyHandler } from "../../lib/key-dispatcher";
import { Button } from "../ui/button";
import { MailNotification } from "./MailNotification";

const markDoneNoticeStyles =
  "\n  @media (min-width: 768px) and (pointer: fine) {\n  }\n\n  @media (pointer: coarse) and (max-width: 700px) and (orientation: portrait) {\n  }\n";

export function ArchiveUndoNotification({
  title,
  message,
  undoLabel,
  onUndo,
  onDismiss,
  disabled = false,
  plainMarkDone = false,
  archiveReceipt = false,
  autoDismissMs = 8000,
  retryLabel,
  onRetry,
}: {
  title?: string | undefined;
  message: string;
  undoLabel: string;
  onUndo: () => void | boolean;
  onDismiss: () => void;
  disabled?: boolean;
  plainMarkDone?: boolean;
  archiveReceipt?: boolean;
  autoDismissMs?: number;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The owner passes a fresh dismiss callback on every render; the timer must
  // not restart with it or a busy parent keeps the notice up indefinitely.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);
  const consumed = useRef(false);
  const [undoPending, setUndoPending] = useState(false);
  // Standalone notices own the corner by default. When a shared slot provider
  // hides this notice, the child reports it here so the global shortcut goes
  // silent instead of writing an inverse action behind the current notice.
  const noticeVisible = useRef(true);
  const setNoticeVisible = useCallback((visible: boolean) => {
    noticeVisible.current = visible;
  }, []);
  const undo = useCallback(() => {
    if (!noticeVisible.current || disabled || consumed.current) return;
    consumed.current = true;
    const accepted = onUndo();
    if (accepted === false) {
      consumed.current = false;
      return;
    }
    // The touch notice stays mounted until Search commits. Acknowledge the
    // accepted tap while keeping the synchronous guard for repeat shortcuts.
    if (plainMarkDone && accepted) setUndoPending(true);
  }, [disabled, onUndo, plainMarkDone]);
  const hovered = useRef(false);
  const startTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (hovered.current) return;
    timer.current = setTimeout(() => dismissRef.current(), autoDismissMs);
  }, [autoDismissMs]);
  useEffect(() => {
    if (!disabled) startTimer();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [disabled, startTimer]);
  useEffect(() => {
    const handler = (event: KeyboardEvent, info: { overlayOpen: boolean }) => {
      const target = event.target;
      if (
        !noticeVisible.current ||
        info.overlayOpen ||
        event.defaultPrevented ||
        disabled ||
        event.altKey ||
        event.shiftKey ||
        (event.metaKey && event.ctrlKey) ||
        event.key.toLowerCase() !== "z" ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
      )
        return;
      event.preventDefault();
      undo();
    };
    return registerKeyHandler(handler);
  }, [disabled, undo]);
  return (
    <div
      onMouseEnter={() => {
        hovered.current = true;
        if (timer.current) clearTimeout(timer.current);
      }}
      onMouseLeave={() => {
        hovered.current = false;
        if (!disabled) startTimer();
      }}
      aria-busy={disabled}
    >
      {plainMarkDone ? (
        <style href="mail-mark-done-notice" precedence="default">
          {markDoneNoticeStyles}
        </style>
      ) : null}
      <MailNotification
        className={
          archiveReceipt
            ? "mail-mark-done-notice mail-archive-receipt"
            : plainMarkDone
              ? "mail-mark-done-notice"
              : ""
        }
        title={title}
        message={message}
        archiveUndo
        onDismiss={onDismiss}
        onVisibilityChange={setNoticeVisible}
        action={
          <Button
            variant="ghost"
            type="button"
            className={plainMarkDone ? "mail-mark-done-undo" : undefined}
            onClick={disabled && onRetry ? onRetry : undo}
            aria-busy={undoPending && !disabled}
            disabled={disabled ? !onRetry : undoPending}
          >
            {disabled && onRetry ? retryLabel : undoLabel}
          </Button>
        }
      />
    </div>
  );
}

import { IconX } from "@tabler/icons-react";
import { useLayoutEffect, useMemo, type ReactNode } from "react";

import { Button } from "../ui/button";
import { useMailNotificationSlot } from "./mail-notification-slot";

export function MailNotification({
  title,
  message,
  onDismiss,
  action,
  role = "status",
  className,
  archiveUndo = false,
  onVisibilityChange,
}: {
  title?: string | undefined;
  message: string;
  onDismiss: () => void;
  action?: ReactNode;
  /** Backward-compatible: defaults to the existing polite status surface. */
  role?: "status" | "alert";
  /** Optional extra class for a caller-owned notice variant. */
  className?: string;
  archiveUndo?: boolean;
  /**
   * Reports whether this notice currently owns the shared slot. Fires for
   * hidden notices too, so a caller can keep its own shortcuts in sync.
   */
  onVisibilityChange?: (visible: boolean) => void;
}) {
  // A notice keeps its slot until it semantically changes. Callback and
  // action-node identities deliberately do not retokenize it, so a hidden
  // notice cannot steal the slot from the notice that replaced it.
  const token = useMemo(() => ({}), [title, message, role, className]);
  const visible = useMailNotificationSlot(token);
  useLayoutEffect(() => {
    onVisibilityChange?.(visible);
    return () => onVisibilityChange?.(false);
  }, [onVisibilityChange, visible]);
  if (!visible) return null;
  return (
    <div
      role={role}
      aria-label="Mail notification"
      data-floating-window
      data-archive-undo-notice={archiveUndo ? "true" : undefined}
      className={`mail-notification absolute bottom-5 right-5 z-[1000] flex max-w-sm items-center gap-3 rounded-md border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg${
        className ? ` ${className}` : ""
      }`}
    >
      <span className="mail-notification-text min-w-0 flex-1">
        {title ? (
          <span className="mail-notification-title block font-medium">
            {title}
          </span>
        ) : null}
        <span className="mail-notification-message block whitespace-pre-line">
          {message}
        </span>
      </span>
      {action}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Dismiss notification"
        onClick={(event) => {
          event.stopPropagation();
          onDismiss();
        }}
        className="size-7 shrink-0 opacity-30 transition-opacity duration-150 ease-[ease] hover:opacity-50"
      >
        <IconX aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

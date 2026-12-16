import { createPortal } from "react-dom";

import { Button } from "../ui/button";
import { MailNotification } from "./MailNotification";

/**
 * Global failure notice for the conversation summary flow.
 *
 * A failed generation is a persistent, workspace-level notice (fixed copy and
 * an explicit Retry), never an inline row inside the summary shell. It is
 * portaled to the workspace host when one exists so it is positioned by the
 * app shell rather than contained by the summary; in the absence of a host it
 * falls back to `document.body`. The notice has no timer: it stays until the
 * user dismisses it or starts another attempt.
 */
export function MailThreadSummaryNotification({
  host,
  message,
  retryLabel,
  onRetry,
  onDismiss,
}: {
  host?: HTMLElement | null;
  message: string;
  retryLabel: string;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  if (typeof document === "undefined") return null;
  const target = host ?? document.body;

  return createPortal(
    <MailNotification
      message={message}
      onDismiss={onDismiss}
      role="alert"
      className="mail-thread-summary--error"
      action={
        <Button
          type="button"
          variant="ghost"
          className="mail-thread-summary-retry"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      }
    />,
    target,
  );
}

import { IconX } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { useTouchOnlyInput } from "../../hooks/use-touch-only-input";
import { useMailHouseRoot } from "../../house/mail-house";

import "./mail-inbox-selection-hint.css";

/** Which transient selection tip is currently requested. */
export type MailInboxSelectionHintKind =
  | "select"
  | "deselect"
  | "selectAll"
  | "unselectAll";

/**
 * A request to show one selection tip. The `id` is monotonic so a tip that
 * was shown earlier can never dismiss a newer one.
 */
export interface MailInboxSelectionHintRequest {
  id: number;
  kind: MailInboxSelectionHintKind;
}

/** The default auto-hide deadline; a replacement request restarts it. */
const SELECTION_HINT_AUTO_HIDE_MS = 10_000;
/** The exit fade; the node leaves the tree just after the CSS transition. */
const SELECTION_HINT_EXIT_MS = 514;

function selectionHintModifierKey() {
  // Show the active platform's primary modifier.
  if (typeof navigator !== "undefined" && /Win/i.test(navigator.platform)) {
    return "Ctrl";
  }
  return "⌘";
}

function SelectionHintKey({ children }: { children: ReactNode }) {
  return (
    <span className="mail-inbox-selection-hint-key">
      <span className="mail-inbox-selection-hint-key-inner">{children}</span>
    </span>
  );
}

/**
 * The transient keyboard-selection tip that appears at the bottom of the
 * viewport. It is intentionally self-dismissing: it fades after its deadline
 * or when its own close control is used, and a newer request always replaces
 * the previous one without an old timer being able to cancel it.
 */
export function MailInboxSelectionHint({
  t,
  request,
  onDismiss,
}: {
  t: (key: string) => string;
  request:
    | MailInboxSelectionHintRequest
    | { id: number; kind: "action"; shortcut: string; text: string }
    | null;
  onDismiss: (id: number) => void;
}) {
  // The tips name keys a touch-only device does not have.
  const touchOnly = useTouchOnlyInput();
  const houseRoot = useMailHouseRoot("hint");
  const [dismissedId, setDismissedId] = useState<number | null>(null);
  const activeIdRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const id = request?.id ?? null;
    if (id === null) {
      activeIdRef.current = null;
      clearTimers();
      return;
    }
    // Re-renders with the same request (or a changing callback identity) must
    // not restart the deadline or replay the tip. If both timers are gone the
    // effect is being replayed by a development double-invoke, so reschedule.
    if (
      activeIdRef.current === id &&
      (autoHideTimerRef.current !== null || exitTimerRef.current !== null)
    ) {
      return;
    }
    activeIdRef.current = id;
    clearTimers();
    autoHideTimerRef.current = setTimeout(() => {
      if (activeIdRef.current !== id) return;
      setDismissedId(id);
      exitTimerRef.current = setTimeout(() => {
        if (activeIdRef.current !== id) return;
        onDismiss(id);
      }, SELECTION_HINT_EXIT_MS);
    }, SELECTION_HINT_AUTO_HIDE_MS);
  }, [request, clearTimers, onDismiss]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  if (!request || touchOnly || typeof document === "undefined") return null;

  // The tip is visible until its own id has been dismissed; a replacement
  // request carries a fresh id, so it fades straight back in.
  const visible = dismissedId !== request.id;
  const action = request.kind === "action" ? request : null;
  const [prefix, suffix] = action?.text.split("__KEY__") ?? [];

  const handleClose = () => {
    const id = activeIdRef.current;
    if (id === null) return;
    // Stop the auto-hide and hand over to the shared exit timer so an exiting
    // tip still yields to a newer request.
    clearTimers();
    setDismissedId(id);
    exitTimerRef.current = setTimeout(() => {
      if (activeIdRef.current !== id) return;
      onDismiss(id);
    }, SELECTION_HINT_EXIT_MS);
  };

  return createPortal(
    <div
      {...houseRoot}
      className="mail-inbox-selection-hint"
      data-mail-inbox-selection-hint={request.kind}
      data-state={visible ? "open" : "closed"}
    >
      <div className="mail-inbox-selection-hint-inner" role="status">
        {action ? (
          <>
            <span className="mail-inbox-selection-hint-text">{prefix}</span>
            <SelectionHintKey>{action.shortcut}</SelectionHintKey>
            <span className="mail-inbox-selection-hint-text">{suffix}</span>
          </>
        ) : request.kind === "unselectAll" ? (
          <>
            <span className="mail-inbox-selection-hint-text">
              {t("mail.inbox.selectionHintUnselectAllPrefix")}
            </span>
            <span className="mail-inbox-selection-hint-keys">
              <SelectionHintKey>esc</SelectionHintKey>
            </span>
            <span className="mail-inbox-selection-hint-text">
              {t("mail.inbox.selectionHintUnselectAllSuffix")}
            </span>
          </>
        ) : request.kind === "selectAll" ? (
          <>
            <span className="mail-inbox-selection-hint-text">
              {t("mail.inbox.selectionHintSelectAllPrefix")}
            </span>
            <span className="mail-inbox-selection-hint-keys">
              <SelectionHintKey>{selectionHintModifierKey()}</SelectionHintKey>
              <SelectionHintKey>A</SelectionHintKey>
            </span>
            <span className="mail-inbox-selection-hint-text">
              {t("mail.inbox.selectionHintSelectAllSuffix")}
            </span>
          </>
        ) : (
          <>
            <span className="mail-inbox-selection-hint-text">
              {t("mail.inbox.selectionHintTipPrefix")}
            </span>
            <span className="mail-inbox-selection-hint-keys">
              <SelectionHintKey>X</SelectionHintKey>
            </span>
            <span className="mail-inbox-selection-hint-text">
              {request.kind === "deselect"
                ? t("mail.inbox.selectionHintDeselectSuffix")
                : t("mail.inbox.selectionHintSelectSuffix")}
            </span>
          </>
        )}
        <button
          type="button"
          className="mail-inbox-selection-hint-close"
          aria-label={
            action
              ? t("mail.thread.summaryEducation.dismiss")
              : t("mail.inbox.selectionHintDismiss")
          }
          onClick={handleClose}
        >
          <IconX
            aria-hidden="true"
            className="mail-inbox-selection-hint-close-icon"
          />
        </button>
      </div>
    </div>,
    document.body,
  );
}

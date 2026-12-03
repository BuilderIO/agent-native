import { Share1Icon } from "@radix-ui/react-icons";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
} from "react";

import { Button } from "@/components/ui/button";
import { isPlatformPrimaryModifier } from "@/hooks/useDesignHotkeys";

export const ACTIONS_ISLAND_OPEN_DELAY_MS = 150;
export const ACTIONS_ISLAND_CLOSE_DELAY_MS = 300;

const HELD_OPEN_SELECTOR =
  '[aria-expanded="true"], [aria-pressed="true"], [data-state="open"]';
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function InteractActionsIsland({
  label,
  unreadLabel,
  hasUnreadComments,
  children,
}: {
  label: string;
  unreadLabel: string;
  hasUnreadComments: boolean;
  children: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const foldedButtonRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerInsideRef = useRef(false);
  const keyboardModalityRef = useRef(false);
  const focusOnOpenRef = useRef<"first" | "last" | null>(null);
  const restoreFocusRef = useRef(false);
  const suppressFocusOpenRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const shouldStayOpen = useCallback(() => {
    if (pointerInsideRef.current) return true;
    if (contentRef.current?.querySelector(HELD_OPEN_SELECTOR)) return true;
    return (
      keyboardModalityRef.current &&
      Boolean(rootRef.current?.contains(document.activeElement))
    );
  }, []);

  const fold = useCallback(() => {
    clearTimer();
    restoreFocusRef.current = Boolean(
      contentRef.current?.contains(document.activeElement),
    );
    setOpen(false);
  }, [clearTimer]);

  const unfold = useCallback(
    (focus: "first" | "last" | null) => {
      clearTimer();
      focusOnOpenRef.current = focus;
      setOpen(true);
    },
    [clearTimer],
  );

  const scheduleClose = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (!shouldStayOpen()) fold();
    }, ACTIONS_ISLAND_CLOSE_DELAY_MS);
  }, [clearTimer, fold, shouldStayOpen]);

  useLayoutEffect(() => {
    if (open) {
      const focus = focusOnOpenRef.current;
      focusOnOpenRef.current = null;
      if (focus) {
        const focusable = Array.from(
          contentRef.current?.querySelectorAll<HTMLElement>(
            FOCUSABLE_SELECTOR,
          ) ?? [],
        );
        const target = focus === "first" ? focusable.shift() : focusable.pop();
        target?.focus();
      }
      if (!shouldStayOpen()) scheduleClose();
      return;
    }
    if (restoreFocusRef.current) {
      restoreFocusRef.current = false;
      suppressFocusOpenRef.current = true;
      foldedButtonRef.current?.focus();
      suppressFocusOpenRef.current = false;
    }
  }, [open, scheduleClose, shouldStayOpen]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new MutationObserver(() => {
      const held = Boolean(content.querySelector(HELD_OPEN_SELECTOR));
      if (!openRef.current) {
        if (held) unfold(null);
        return;
      }
      if (!shouldStayOpen()) scheduleClose();
    });
    observer.observe(content, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded", "aria-pressed", "data-state"],
    });
    if (content.querySelector(HELD_OPEN_SELECTOR)) unfold(null);
    return () => observer.disconnect();
  }, [scheduleClose, shouldStayOpen, unfold]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      keyboardModalityRef.current = true;
      if (
        isPlatformPrimaryModifier(event) &&
        event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault();
        if (openRef.current) fold();
        else unfold("last");
      }
    };
    const onPointerDown = () => {
      keyboardModalityRef.current = false;
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [fold, unfold]);

  useEffect(() => clearTimer, [clearTimer]);

  const handleFoldedFocus = (event: FocusEvent<HTMLButtonElement>) => {
    if (suppressFocusOpenRef.current || !keyboardModalityRef.current) return;
    const from = event.relatedTarget;
    const forward =
      from instanceof Node &&
      Boolean(
        from.compareDocumentPosition(event.currentTarget) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    unfold(forward ? "first" : "last");
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "Escape" ||
      !openRef.current ||
      !(event.target instanceof Node) ||
      !rootRef.current?.contains(event.target)
    ) {
      return;
    }
    fold();
  };

  const accessibleName = hasUnreadComments ? `${label}, ${unreadLabel}` : label;

  return (
    <div
      ref={rootRef}
      data-design-actions-island={open ? "open" : "folded"}
      onPointerEnter={() => {
        pointerInsideRef.current = true;
        if (openRef.current) {
          clearTimer();
          return;
        }
        clearTimer();
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          unfold(null);
        }, ACTIONS_ISLAND_OPEN_DELAY_MS);
      }}
      onPointerLeave={() => {
        pointerInsideRef.current = false;
        if (openRef.current) scheduleClose();
        else clearTimer();
      }}
      onBlur={(event) => {
        if (
          openRef.current &&
          !(
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          )
        ) {
          scheduleClose();
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={contentRef}
        hidden={!open}
        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-4 motion-safe:duration-150"
      >
        {children}
      </div>
      {open ? null : (
        <div className="flex h-[var(--design-column-head-height)] items-center px-[calc(var(--design-baseline-unit)*2)]">
          <Button
            ref={foldedButtonRef}
            type="button"
            size="icon"
            data-design-actions-island-toggle
            aria-label={accessibleName}
            aria-expanded={false}
            aria-keyshortcuts="Shift+Meta+S Shift+Control+S"
            onFocus={handleFoldedFocus}
            onClick={() => unfold(keyboardModalityRef.current ? "last" : null)}
            // guard:allow-part-geometry the folded island must match the Share button it replaces, which uses the Design control height
            className="design-focus-ring relative size-[var(--design-control-height)] shadow-none [&_svg]:size-[var(--design-icon-size)]"
          >
            <Share1Icon className="design-ui-icon" aria-hidden="true" />
            {hasUnreadComments ? (
              <span
                aria-hidden="true"
                data-design-actions-island-unread-dot
                className="absolute -end-0.5 -top-0.5 size-1.5 rounded-full bg-[var(--design-brand)] ring-2 ring-[var(--design-editor-panel-bg)]"
              />
            ) : null}
          </Button>
        </div>
      )}
    </div>
  );
}

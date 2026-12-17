import { useEffect, useRef } from "react";

export function useEditorFocusReturn(
  editorOpen: boolean,
  waitingForPlan = false,
) {
  const openerRef = useRef<HTMLElement | null>(null);
  const captureOpener = () => {
    const active = document.activeElement;
    openerRef.current =
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest("[data-calendar-event-editor], #calendar-event-popover")
        ? active
        : null;
  };
  useEffect(() => {
    if (editorOpen) return;
    const captured = openerRef.current;
    if (captured?.dataset.planEventId && waitingForPlan) return;
    openerRef.current = null;
    // The editor temporarily replaces the day plan. Resolve its remounted
    // button by event identity, even if the event moved within the list.
    const planId = captured?.dataset.planEventId;
    const opener =
      planId && !captured.isConnected
        ? document.querySelector<HTMLElement>(
            `[data-plan-event-id="${CSS.escape(planId)}"]`,
          )
        : captured;
    if (!opener) return;
    if (
      !opener.isConnected ||
      document.querySelector(
        '[role="dialog"][data-state="open"], dialog[open], [role="dialog"]:not([data-state])',
      )
    )
      return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    opener.focus({ preventScroll: true });
  }, [editorOpen, waitingForPlan]);
  return captureOpener;
}

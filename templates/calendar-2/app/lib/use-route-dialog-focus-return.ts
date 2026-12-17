import { useEffect, useLayoutEffect, useRef } from "react";

// The dialog's route and the calendar's routes are different route modules, so the shell remounts
// when it closes. The open dialog has to be remembered outside any one mounted shell.
let opened: { opener: HTMLElement | null } | null = null;

const RESTORE_WINDOW_MS = 1000;

function focusIsLost() {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
}

/**
 * A dialog that lives at its own route makes the page behind it inert, so closing it leaves focus on
 * `<body>` and the next key press has nowhere to land. Remember the element that held focus when the
 * route opened and hand focus back when it closes, or to `fallback` when that element is gone (the
 * shell remounts across the route change, so it usually is).
 */
export function useRouteDialogFocusReturn(
  active: boolean,
  fallback: () => HTMLElement | null,
) {
  useLayoutEffect(() => {
    if (!active || opened) return;
    const focused = document.activeElement;
    opened = {
      opener:
        focused instanceof HTMLElement && focused !== document.body
          ? focused
          : null,
    };
  }, [active]);

  // Read when the dialog closes, so the latest fallback is used without restarting the restore.
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  useEffect(() => {
    if (active || !opened) return;
    const { opener } = opened;
    opened = null;
    const deadline = Date.now() + RESTORE_WINDOW_MS;
    let frame = 0;
    // The page is inert until the route change commits and the grid may still be loading, so keep
    // trying until focus lands or something else takes it.
    const restore = () => {
      if (!focusIsLost()) return;
      const target =
        opener?.isConnected === true ? opener : fallbackRef.current();
      if (target) {
        target.focus({ preventScroll: true });
        if (document.activeElement === target) return;
      }
      if (Date.now() < deadline) frame = requestAnimationFrame(restore);
    };
    frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [active]);
}

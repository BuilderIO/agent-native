import { useEffect } from "react";

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 10;

/**
 * A touch hold on an inbox row enters multi-select by pressing the row's own
 * "Select conversation" control; the click that follows the release must not
 * also open the conversation.
 */
export function useRowLongPressSelect() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let resetFiredTimer: ReturnType<typeof setTimeout> | null = null;
    let start: { x: number; y: number } | null = null;
    let startedAt: number | null = null;
    let activeShell: HTMLElement | null = null;
    let activeThreadId: string | null = null;
    let fired = false;

    const cancel = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      start = null;
      startedAt = null;
      activeShell = null;
      activeThreadId = null;
    };

    const triggerSelect = () => {
      let shell = activeShell;
      if ((!shell || !shell.isConnected) && activeThreadId) {
        shell = document.querySelector<HTMLElement>(
          `.mail-row-shell[data-mail-thread-id="${CSS.escape(activeThreadId)}"]`,
        );
      }
      if (!shell) return;
      const select = shell.querySelector<HTMLButtonElement>(
        ".mail-row-select-glyph, [data-mail-row-select]",
      );
      if (!select) return;
      select.click();
      fired = true;
    };

    const onTouchStart = (event: TouchEvent) => {
      cancel();
      if (resetFiredTimer) {
        clearTimeout(resetFiredTimer);
        resetFiredTimer = null;
      }
      fired = false;
      if (event.touches.length !== 1) return;
      const target = event.target as Element | null;
      const shell = target?.closest<HTMLElement>(".mail-row-shell");
      if (!shell || target?.closest(".mail-row-select-glyph")) return;
      const touch = event.touches[0];
      if (!touch) return;
      start = { x: touch.clientX, y: touch.clientY };
      startedAt = performance.now();
      activeShell = shell;
      activeThreadId = shell.dataset.mailThreadId ?? null;
      timer = setTimeout(() => {
        timer = null;
        triggerSelect();
      }, LONG_PRESS_MS);
    };

    const onTouchEnd = () => {
      if (
        !fired &&
        timer !== null &&
        startedAt !== null &&
        performance.now() - startedAt >= LONG_PRESS_MS
      ) {
        triggerSelect();
      }
      cancel();
      if (fired) {
        if (resetFiredTimer) clearTimeout(resetFiredTimer);
        resetFiredTimer = setTimeout(() => {
          resetFiredTimer = null;
          fired = false;
        }, 600);
      }
    };

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !timer || !touch) return;
      if (
        Math.abs(touch.clientX - start.x) > MOVE_TOLERANCE_PX ||
        Math.abs(touch.clientY - start.y) > MOVE_TOLERANCE_PX
      )
        cancel();
    };

    const onClick = (event: MouseEvent) => {
      if (!fired) return;
      fired = false;
      if (resetFiredTimer) {
        clearTimeout(resetFiredTimer);
        resetFiredTimer = null;
      }
      if ((event.target as Element | null)?.closest(".mail-row-shell")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onContextMenu = (event: Event) => {
      if (fired) event.preventDefault();
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onContextMenu);
    return () => {
      cancel();
      if (resetFiredTimer) clearTimeout(resetFiredTimer);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", cancel);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);
}

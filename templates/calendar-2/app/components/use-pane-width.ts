import { useCallback, useRef, useState } from "react";

export const PANE_HIDES_CONTEXT_PANEL_BELOW = 1280;
export const PANE_HIDES_SIDEBAR_BELOW = 800;

// A pane with no layout box (display: none, detached, no layout engine) measures 0. That is an
// unmeasured pane, not a narrow one, so it must not hide the panels.
function measuredWidth(width: number): number | null {
  return width > 0 ? width : null;
}

export function usePaneWidth() {
  const [width, setWidth] = useState<number | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    setWidth(measuredWidth(node.getBoundingClientRect().width));
    observer.current = new ResizeObserver(([entry]) => {
      if (entry) setWidth(measuredWidth(entry.contentRect.width));
    });
    observer.current.observe(node);
  }, []);
  return [ref, width] as const;
}

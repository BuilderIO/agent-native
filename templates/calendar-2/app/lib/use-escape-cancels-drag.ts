import { useEffect, type MutableRefObject } from "react";

/**
 * Escape abandons a pointer drag that has crossed its start threshold; the
 * candidate is dropped so the release commits nothing. Capture phase, so the
 * keyboard layers behind it do not also handle the same keystroke.
 */
export function useEscapeCancelsDrag<Candidate extends { dragging: boolean }>(
  candidate: MutableRefObject<Candidate | null>,
  onCancel?: (candidate: Candidate) => void,
) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const active = candidate.current;
      if (event.key !== "Escape" || !active?.dragging) return;
      event.preventDefault();
      event.stopPropagation();
      candidate.current = null;
      onCancel?.(active);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });
}

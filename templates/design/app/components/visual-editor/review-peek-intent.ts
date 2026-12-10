import { useCallback, useEffect, useRef, useState } from "react";

export const PEEK_CLOSE_DELAY_MS = 120;

export function usePeekIntent(closeDelay = PEEK_CLOSE_DELAY_MS) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const enter = useCallback(() => {
    cancel();
    setHovered(true);
  }, [cancel]);
  const leave = useCallback(() => {
    cancel();
    timer.current = setTimeout(() => {
      timer.current = null;
      setHovered(false);
    }, closeDelay);
  }, [cancel, closeDelay]);
  const dismiss = useCallback(() => {
    cancel();
    setHovered(false);
  }, [cancel]);
  useEffect(() => cancel, [cancel]);
  return {
    wanted: hovered || focused,
    enter,
    leave,
    dismiss,
    focus: useCallback(() => setFocused(true), []),
    blur: useCallback(() => setFocused(false), []),
  };
}

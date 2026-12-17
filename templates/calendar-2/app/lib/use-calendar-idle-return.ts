import { useEffect, useRef } from "react";

export const CALENDAR_IDLE_RETURN_MS = 6 * 60 * 60 * 1000;

export function useCalendarIdleReturn(
  navigationKey: string,
  onReturn: () => void,
) {
  const onReturnRef = useRef(onReturn);
  onReturnRef.current = onReturn;
  const awaySinceRef = useRef<number | null>(null);
  useEffect(() => {
    if (awaySinceRef.current !== null) awaySinceRef.current = Date.now();
  }, [navigationKey]);
  useEffect(() => {
    const leave = () => {
      awaySinceRef.current ??= Date.now();
    };
    const comeBack = () => {
      const awaySince = awaySinceRef.current;
      awaySinceRef.current = null;
      if (
        awaySince !== null &&
        Date.now() - awaySince >= CALENDAR_IDLE_RETURN_MS
      )
        onReturnRef.current();
    };
    const onBlur = () => {
      if (document.activeElement?.tagName !== "IFRAME") leave();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") leave();
      else comeBack();
    };
    if (document.visibilityState === "hidden") leave();
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", comeBack);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", comeBack);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);
}

import { useCallback, useEffect, useRef } from "react";

const OPENER_SELECTOR = "button, a[href], [role='button'], [tabindex]";

export function useFocusOpener() {
  const lastRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target !== document.body)
        lastRef.current = event.target;
    };
    const onPointerDown = (event: PointerEvent) => {
      const control =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(OPENER_SELECTOR)
          : null;
      if (control) lastRef.current = control;
    };
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);
  return useCallback((): HTMLElement | null => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body)
      return active;
    return lastRef.current?.isConnected ? lastRef.current : null;
  }, []);
}

export function restoreFocusToOpener(opener: HTMLElement | null) {
  if (!opener) return;
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active !== opener) return;
      if (opener.isConnected) opener.focus({ preventScroll: true });
    }),
  );
}

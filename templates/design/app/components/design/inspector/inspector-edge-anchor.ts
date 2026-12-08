import { useId, useMemo } from "react";

export function inspectorEdgeAnchor(
  getTrigger: () => Element | null | undefined,
) {
  return {
    getBoundingClientRect(): DOMRect {
      const trigger = getTrigger();
      if (!trigger) return new DOMRect();
      const rect = trigger.getBoundingClientRect();
      const panel = trigger.closest("[data-design-inspector-frame]");
      if (!panel) return rect;
      return new DOMRect(
        panel.getBoundingClientRect().left,
        rect.top,
        0,
        rect.height,
      );
    },
    get contextElement() {
      return getTrigger() ?? undefined;
    },
  };
}

let pressedTrigger: Element | null = null;
let watchingPresses = false;

function watchPresses() {
  if (watchingPresses || typeof document === "undefined") return;
  watchingPresses = true;
  const remember = (target: EventTarget | null) => {
    const control =
      target instanceof Element ? target.closest("[aria-haspopup]") : null;
    if (control) pressedTrigger = control;
  };
  document.addEventListener("pointerdown", (event) => remember(event.target), {
    capture: true,
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter" || event.key === " ") remember(event.target);
    },
    { capture: true },
  );
}

export function triggerOfPopup(popupId: string): Element | null {
  return (
    document.querySelector(`[aria-controls="${CSS.escape(popupId)}"]`) ??
    (pressedTrigger?.isConnected ? pressedTrigger : null)
  );
}

export function useInspectorEdgeAnchor() {
  watchPresses();
  const id = useId();
  const anchor = useMemo(
    () => inspectorEdgeAnchor(() => triggerOfPopup(id)),
    [id],
  );
  return { id, anchor };
}

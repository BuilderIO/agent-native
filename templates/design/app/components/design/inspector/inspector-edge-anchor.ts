import { useId, useMemo } from "react";

/**
 * Places an inspector dialog against the inspector's left edge, level with
 * the row that opened it, so every dialog opens in the same column and none
 * covers the panel it edits. A trigger outside the inspector, such as a swatch
 * inside another dialog, keeps its own rect.
 */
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

/**
 * Base UI links a trigger to its popup by `aria-controls` only after the first
 * positioning pass, and a virtual anchor is not measured again on its own, so
 * the control the user just pressed stands in until the link exists.
 */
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

/** The trigger of the popup with `popupId`, which Base UI links by `aria-controls`. */
export function triggerOfPopup(popupId: string): Element | null {
  return (
    document.querySelector(`[aria-controls="${CSS.escape(popupId)}"]`) ??
    (pressedTrigger?.isConnected ? pressedTrigger : null)
  );
}

/** An id for a popup and an edge anchor that finds that popup's trigger. */
export function useInspectorEdgeAnchor() {
  watchPresses();
  const id = useId();
  const anchor = useMemo(
    () => inspectorEdgeAnchor(() => triggerOfPopup(id)),
    [id],
  );
  return { id, anchor };
}

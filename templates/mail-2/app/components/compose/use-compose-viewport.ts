import { useEffect, type RefObject } from "react";

export function useComposeViewport(
  formRef: RefObject<HTMLFormElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const form = formRef.current;
    const viewport = window.visualViewport;
    if (!enabled || !form || !viewport) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const keyboardOpen = window.innerHeight - viewport.height > 120;
        const keyboardState = String(keyboardOpen);
        if (form.dataset.keyboardOpen !== keyboardState) {
          form.dataset.keyboardOpen = keyboardState;
        }
        form.style.setProperty(
          "--mail-compose-viewport-top",
          `${viewport.offsetTop}px`,
        );
        form.style.setProperty(
          "--mail-compose-viewport-height",
          `${viewport.height}px`,
        );
        const pane = form
          .closest(".mail-workspace-main")
          ?.getBoundingClientRect();
        const left = Math.max(0, pane?.left ?? 0);
        const right = Math.min(
          window.innerWidth,
          pane?.right ?? window.innerWidth,
        );
        form.style.setProperty("--mail-compose-viewport-left", `${left}px`);
        form.style.setProperty(
          "--mail-compose-viewport-width",
          `${Math.max(0, right - left)}px`,
        );
        if (!keyboardOpen || form.dataset.windowMode === "inline") return;
        const focused = document.activeElement;
        if (!(focused instanceof HTMLElement) || !form.contains(focused))
          return;
        const selection = document.getSelection();
        const caret =
          focused.isContentEditable &&
          selection?.rangeCount &&
          focused.contains(selection.anchorNode)
            ? selection.getRangeAt(0).getBoundingClientRect()
            : null;
        if (caret && caret.height > 0) {
          const top = viewport.offsetTop + 16;
          const bottom = viewport.offsetTop + viewport.height - 16;
          if (caret.bottom > bottom) form.scrollTop += caret.bottom - bottom;
          else if (caret.top < top) form.scrollTop += caret.top - top;
          return;
        }
        const bounds = focused.getBoundingClientRect();
        if (
          bounds.top < viewport.offsetTop ||
          bounds.bottom > viewport.offsetTop + viewport.height
        )
          focused.scrollIntoView({ block: "nearest" });
      });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    form.addEventListener("focusin", update);
    form.addEventListener("input", update);
    document.addEventListener("selectionchange", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      form.removeEventListener("focusin", update);
      form.removeEventListener("input", update);
      document.removeEventListener("selectionchange", update);
      delete form.dataset.keyboardOpen;
      form.style.removeProperty("--mail-compose-viewport-top");
      form.style.removeProperty("--mail-compose-viewport-height");
      form.style.removeProperty("--mail-compose-viewport-left");
      form.style.removeProperty("--mail-compose-viewport-width");
    };
  }, [formRef, enabled]);
}

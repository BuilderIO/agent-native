import { useEffect } from "react";

const TEXT_INPUT_TYPES = new Set(["", "text", "number", "search", "url"]);

function isSelectAllTarget(
  target: EventTarget | null,
): target is HTMLInputElement {
  return (
    target instanceof HTMLInputElement &&
    TEXT_INPUT_TYPES.has(target.type) &&
    !target.readOnly &&
    !target.disabled
  );
}

export function useSelectAllOnFocus(): void {
  useEffect(() => {
    let focusedByPointer: HTMLInputElement | null = null;

    const onMouseDown = (event: MouseEvent) => {
      const { target } = event;
      focusedByPointer =
        isSelectAllTarget(target) && document.activeElement !== target
          ? target
          : null;
    };
    const onFocusIn = (event: FocusEvent) => {
      if (isSelectAllTarget(event.target)) event.target.select();
    };
    const onMouseUp = (event: MouseEvent) => {
      if (focusedByPointer && event.target === focusedByPointer) {
        event.preventDefault();
      }
      focusedByPointer = null;
    };

    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("mouseup", onMouseUp, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("mouseup", onMouseUp, true);
    };
  }, []);
}

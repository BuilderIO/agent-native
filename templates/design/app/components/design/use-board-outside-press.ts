import { useEffect, type RefObject } from "react";

export const BOARD_POINTER_DOWN = "agent-native:board-pointer-down";

export function dispatchHostOutsidePress(pointerType: string): void {
  const base = { bubbles: false, cancelable: false, button: 0 };
  const pointer = { ...base, pointerType, isPrimary: true };
  const click = { ...base, detail: 1 };
  const body = document.body;
  body.dispatchEvent(new PointerEvent("pointerdown", pointer));
  body.dispatchEvent(new MouseEvent("mousedown", { ...base, detail: 1 }));
  body.dispatchEvent(new PointerEvent("pointerup", pointer));
  body.dispatchEvent(new MouseEvent("mouseup", { ...base, detail: 1 }));
  body.dispatchEvent(new MouseEvent("click", click));
}

export function useBoardOutsidePress(
  iframeRef: RefObject<HTMLIFrameElement | null>,
): void {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.data?.type !== BOARD_POINTER_DOWN) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      dispatchHostOutsidePress(
        typeof e.data.pointerType === "string" ? e.data.pointerType : "mouse",
      );
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [iframeRef]);
}

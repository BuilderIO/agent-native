import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from "react";

export const CHAT_COLUMN_WIDTH_DEFAULT = 400;
export const CHAT_COLUMN_WIDTH_MIN = 320;
/** The app pane keeps at least this much room beside the chat. */
export const APP_PANE_WIDTH_MIN = 360;
const STORAGE_KEY = "dispatch.chat-column-width";
const KEYBOARD_STEP = 16;

export function clampChatColumnWidth(width: number, available: number): number {
  const max = Math.max(CHAT_COLUMN_WIDTH_MIN, available - APP_PANE_WIDTH_MIN);
  return Math.round(Math.min(max, Math.max(CHAT_COLUMN_WIDTH_MIN, width)));
}

function readStoredWidth(): number {
  if (typeof window === "undefined") return CHAT_COLUMN_WIDTH_DEFAULT;
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(value) && value > 0
      ? value
      : CHAT_COLUMN_WIDTH_DEFAULT;
    // coercion-ok: the width is a device preference; unreadable storage keeps the default.
  } catch {
    return CHAT_COLUMN_WIDTH_DEFAULT;
  }
}

function storeWidth(width: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(width));
    // coercion-ok: a width the browser refuses to save still applies for this session.
  } catch {
    return;
  }
}

/**
 * The chat column's width while an app pane sits beside it. The pane takes
 * the rest, so dragging the handle right widens the chat.
 */
export function useChatColumnWidth() {
  const [width, setWidth] = useState(readStoredWidth);
  const widthRef = useRef(width);
  widthRef.current = width;

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    const container = event.currentTarget.parentElement;
    if (!container) return;
    event.preventDefault();
    const available = container.getBoundingClientRect().width;
    const startX = event.clientX;
    const startWidth = clampChatColumnWidth(widthRef.current, available);
    const rtl = getComputedStyle(container).direction === "rtl";
    const move = (moveEvent: globalThis.PointerEvent) => {
      const delta = (moveEvent.clientX - startX) * (rtl ? -1 : 1);
      setWidth(clampChatColumnWidth(startWidth + delta, available));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.removeProperty("cursor");
      storeWidth(widthRef.current);
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }, []);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const container = event.currentTarget.parentElement;
    if (!container) return;
    event.preventDefault();
    const rtl = getComputedStyle(container).direction === "rtl";
    const grow = (event.key === "ArrowRight") !== rtl;
    const next = clampChatColumnWidth(
      widthRef.current + (grow ? KEYBOARD_STEP : -KEYBOARD_STEP),
      container.getBoundingClientRect().width,
    );
    setWidth(next);
    storeWidth(next);
  }, []);

  return { width, onPointerDown, onKeyDown };
}

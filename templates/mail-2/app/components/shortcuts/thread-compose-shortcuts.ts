export type ThreadComposeShortcut = "reply-all" | "forward";

type KeyboardInput = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  repeat?: boolean;
  target?: EventTarget | null;
};

export function resolveThreadComposeShortcut(
  event: KeyboardInput,
  context: {
    editable: boolean;
    overlayOpen: boolean;
    threadOpen: boolean;
  },
): ThreadComposeShortcut | null {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    context.editable ||
    context.overlayOpen ||
    !context.threadOpen ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return null;
  }

  if (
    typeof Element !== "undefined" &&
    event.target instanceof Element &&
    event.target.closest(
      "a, button, input, select, textarea, [role='button'], [role='menuitem'], [contenteditable]:not([contenteditable='false'])",
    )
  ) {
    return null;
  }

  const key = event.key.toLowerCase();
  if (key === "enter") return "reply-all";
  if (key === "f") return "forward";
  return null;
}

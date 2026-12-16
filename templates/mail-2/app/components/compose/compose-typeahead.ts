import { registerKeyHandler } from "../../lib/key-dispatcher";

type TypeaheadTarget = "body" | "to";

const TYPEAHEAD_LIFETIME_MS = 10_000;

let buffered = "";
let held: TypeaheadTarget | null = null;
let stop: (() => void) | null = null;

function typeaheadText(event: KeyboardEvent): string | null {
  if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey)
    return null;
  return event.key.length === 1 ? event.key : null;
}

export function beginComposeTypeahead(target: TypeaheadTarget = "body") {
  if (typeof window === "undefined" || stop) return;
  held = target;
  const drop = () => void endComposeTypeahead();
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") return drop();
    const text =
      target === "to" &&
      event.key === "Enter" &&
      !event.metaKey &&
      !event.ctrlKey
        ? "\n"
        : typeaheadText(event);
    if (text === null) return;
    event.preventDefault();
    buffered += text;
  };
  // Reader shortcuts run before global handlers while focus is still in the thread.
  const unregisterThread = registerKeyHandler(onKeyDown, {
    context: "thread",
    priority: 10,
  });
  const unregister = registerKeyHandler(onKeyDown, {
    editable: true,
    priority: 10,
  });
  window.addEventListener("pointerdown", drop, true);
  const timer = window.setTimeout(drop, TYPEAHEAD_LIFETIME_MS);
  stop = () => {
    unregisterThread();
    unregister();
    window.removeEventListener("pointerdown", drop, true);
    window.clearTimeout(timer);
  };
}

/** Stops holding keys and returns what was held. */
export function endComposeTypeahead(target?: TypeaheadTarget): string {
  if (target && held !== target) return "";
  held = null;
  stop?.();
  stop = null;
  const text = buffered;
  buffered = "";
  return text;
}

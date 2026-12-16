import { useEffect, useRef } from "react";

export type KeyContext =
  | "list"
  | "thread"
  | "calendar"
  | "overlay"
  | "command"
  | "composer";

export type KeyDispatchInfo = {
  editable: boolean;
  context: KeyContext | null;
  overlayOpen: boolean;
};

export type KeyHandlerFn = (
  event: KeyboardEvent,
  info: KeyDispatchInfo,
) => boolean | void;

export type KeyHandlerOptions = {
  context?: KeyContext | undefined;
  editable?: boolean | undefined;
  priority?: number | undefined;
  skipWhenOverlayOpen?: boolean | undefined;
};

type HandlerEntry = {
  fn: KeyHandlerFn;
  context: KeyContext | undefined;
  editable: boolean;
  priority: number;
  skipWhenOverlayOpen: boolean;
  order: number;
};

type ContextEntry = {
  id: number;
  name: KeyContext;
  fn?: KeyHandlerFn | undefined;
  editable: boolean;
};

const OVERLAY_SELECTOR =
  '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"], [data-radix-popper-content-wrapper]';
const EDITABLE_SELECTOR =
  "input, textarea, select, [contenteditable='true'], [contenteditable=''], [role='combobox'], .ProseMirror";

const handlers = new Set<HandlerEntry>();
const overlays: ContextEntry[] = [];
let baseContext: KeyContext | null = null;
let nextId = 1;
let installed: Document | null = null;

export function isEditableKeyTarget(target: EventTarget | null): boolean {
  return (
    typeof HTMLElement !== "undefined" &&
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest(EDITABLE_SELECTOR) !== null)
  );
}

export function isInsideKeyOverlay(target: EventTarget | null): boolean {
  return (
    typeof Element !== "undefined" &&
    target instanceof Element &&
    target.closest(OVERLAY_SELECTOR) !== null
  );
}

function ordered(context: KeyContext | undefined) {
  return [...handlers]
    .filter((entry) => entry.context === context)
    .sort((a, b) => b.priority - a.priority || a.order - b.order);
}

function isExpandedAutocompleteNavigation(event: KeyboardEvent): boolean {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    (event.key !== "ArrowDown" && event.key !== "ArrowUp")
  ) {
    return false;
  }
  const target = event.target;
  return (
    typeof Element !== "undefined" &&
    target instanceof Element &&
    target.getAttribute("aria-autocomplete") === "list" &&
    target.getAttribute("aria-expanded") === "true"
  );
}

export function dispatchKeyEvent(event: KeyboardEvent): void {
  if (event.isComposing || isExpandedAutocompleteNavigation(event)) return;
  const editable = isEditableKeyTarget(event.target);
  if (event.repeat && event.key === "Enter" && !editable) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  const overlayOpen = overlays.length > 0 || isInsideKeyOverlay(event.target);
  const info: KeyDispatchInfo = {
    editable,
    context: overlays.at(-1)?.name ?? baseContext,
    overlayOpen,
  };
  const run = (entry: HandlerEntry) => {
    if (editable && !entry.editable) return false;
    if (overlayOpen && entry.skipWhenOverlayOpen) return false;
    const result = entry.fn(event, info);
    return result === true || event.defaultPrevented;
  };
  const consume = () => {
    if (!editable) event.stopPropagation();
  };
  for (let index = overlays.length - 1; index >= 0; index -= 1) {
    const level = overlays[index];
    if (!level) continue;
    if (level.fn && (!editable || level.editable)) {
      const result = level.fn(event, info);
      if (result === true || event.defaultPrevented) return consume();
    }
    for (const entry of ordered(level.name)) if (run(entry)) return consume();
  }
  if (baseContext && !overlayOpen)
    for (const entry of ordered(baseContext)) if (run(entry)) return consume();
  for (const entry of ordered(undefined)) if (run(entry)) return consume();
}

function listener(event: KeyboardEvent) {
  dispatchKeyEvent(event);
}

export function installKeyDispatcher(doc: Document = document): () => void {
  if (installed && installed !== doc)
    installed.removeEventListener("keydown", listener, true);
  if (installed !== doc) {
    doc.addEventListener("keydown", listener, true);
    installed = doc;
  }
  return () => {
    if (installed === doc && handlers.size === 0 && overlays.length === 0) {
      doc.removeEventListener("keydown", listener, true);
      installed = null;
    }
  };
}

export function registerKeyHandler(
  fn: KeyHandlerFn,
  options: KeyHandlerOptions = {},
): () => void {
  if (typeof document === "undefined") return () => {};
  const entry: HandlerEntry = {
    fn,
    context: options.context,
    editable: options.editable ?? false,
    priority: options.priority ?? 0,
    skipWhenOverlayOpen: options.skipWhenOverlayOpen ?? false,
    order: nextId++,
  };
  handlers.add(entry);
  const uninstall = installKeyDispatcher();
  return () => {
    handlers.delete(entry);
    uninstall();
  };
}

export function setBaseKeyContext(name: KeyContext | null): () => void {
  baseContext = name;
  return () => {
    if (baseContext === name) baseContext = null;
  };
}

export function pushKeyContext(
  name: KeyContext,
  fn?: KeyHandlerFn,
  options: { editable?: boolean } = {},
): () => void {
  const entry: ContextEntry = {
    id: nextId++,
    name,
    fn,
    editable: options.editable ?? false,
  };
  overlays.push(entry);
  const uninstall = installKeyDispatcher();
  return () => {
    const index = overlays.indexOf(entry);
    if (index >= 0) overlays.splice(index, 1);
    uninstall();
  };
}

export function useKeyHandler(
  fn: KeyHandlerFn,
  options: KeyHandlerOptions = {},
): void {
  const latest = useRef(fn);
  latest.current = fn;
  const { context, editable, priority } = options;
  useEffect(
    () =>
      registerKeyHandler((event, info) => latest.current(event, info), {
        context,
        editable,
        priority,
      }),
    [context, editable, priority],
  );
}

export function useKeyContext(
  name: KeyContext,
  active = true,
  fn?: KeyHandlerFn,
  options: { editable?: boolean } = {},
): void {
  const latest = useRef(fn);
  latest.current = fn;
  const editable = options.editable ?? false;
  const hasHandler = fn !== undefined;
  useEffect(
    () =>
      active
        ? pushKeyContext(
            name,
            hasHandler
              ? (event, info) => latest.current?.(event, info)
              : undefined,
            { editable },
          )
        : undefined,
    [name, active, hasHandler, editable],
  );
}

export function useBaseKeyContext(name: KeyContext | null): void {
  useEffect(() => setBaseKeyContext(name), [name]);
}

export function resetKeyDispatcherForTests(): void {
  handlers.clear();
  overlays.length = 0;
  baseContext = null;
  if (installed) installed.removeEventListener("keydown", listener, true);
  installed = null;
}

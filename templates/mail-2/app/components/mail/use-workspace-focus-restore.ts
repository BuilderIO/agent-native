import { useEffect, useRef, type RefObject } from "react";

/**
 * Hands keyboard focus back to the list row (or the open thread) once the last
 * of search, the command menu or the composer closes and nothing took focus,
 * so j/k and the other shortcuts keep a real focus owner instead of <body>.
 */
export function useWorkspaceFocusRestore({
  surfacesOpen,
  threadId,
  selectedId,
  inboxRowRefs,
  setListKeyboardFocused,
}: {
  surfacesOpen: boolean;
  threadId: string | null;
  selectedId: string | null;
  inboxRowRefs: RefObject<ReadonlyMap<string, HTMLElement>>;
  setListKeyboardFocused: (focused: boolean) => void;
}) {
  const wasOpen = useRef(surfacesOpen);
  const latest = useRef({ threadId, selectedId });
  latest.current = { threadId, selectedId };
  useEffect(() => {
    const closed = wasOpen.current && !surfacesOpen;
    wasOpen.current = surfacesOpen;
    if (!closed) return;
    const frame = window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active && active !== document.body) return;
      const { threadId: openThread, selectedId: selected } = latest.current;
      if (openThread) {
        const messages = document.querySelectorAll<HTMLElement>(
          "[data-thread-message-focus]",
        );
        messages[messages.length - 1]?.focus();
        return;
      }
      const rows = inboxRowRefs.current;
      let row = selected ? rows.get(selected) : undefined;
      if (!row?.isConnected) {
        row = undefined;
        for (const candidate of rows.values()) {
          if (
            candidate.isConnected &&
            (!row ||
              (candidate.compareDocumentPosition(row) &
                Node.DOCUMENT_POSITION_FOLLOWING) !==
                0)
          ) {
            row = candidate;
          }
        }
      }
      if (!row) return;
      setListKeyboardFocused(true);
      row.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [surfacesOpen, inboxRowRefs, setListKeyboardFocused]);
}

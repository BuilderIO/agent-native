import { useEffect, useRef } from "react";
import type { Awareness } from "y-protocols/awareness";
import type { Doc as YDoc } from "yjs";

const CHECK_EVERY_MS = 2_000;

/**
 * Tells the server through this editor's presence whether it holds changes that
 * aren't saved. Text missing from the live copy stands only while an editor
 * that may have deleted it is open, so an edit is told before it is sent, and
 * "none" only once the last one has had time to be noticed and saved.
 */
export function useUnsavedPresence(
  awareness: Awareness | null | undefined,
  ydoc: YDoc | null | undefined,
  holdsNothingUnsaved: () => boolean,
): void {
  const check = useRef(holdsNothingUnsaved);
  check.current = holdsNothingUnsaved;
  useEffect(() => {
    if (!awareness || !ydoc) return;
    let told: boolean | null = null;
    let editedAt = 0;
    const tell = (unsaved: boolean) => {
      if (told === unsaved) return;
      told = unsaved;
      awareness.setLocalStateField("holdsUnsaved", unsaved);
    };
    const onUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin === "remote") return;
      editedAt = Date.now();
      tell(true);
    };
    const settle = () => {
      if (told === false || Date.now() - editedAt < CHECK_EVERY_MS) return;
      tell(!check.current());
    };
    settle();
    ydoc.on("update", onUpdate);
    const timer = setInterval(settle, CHECK_EVERY_MS);
    return () => {
      ydoc.off("update", onUpdate);
      clearInterval(timer);
    };
  }, [awareness, ydoc]);
}

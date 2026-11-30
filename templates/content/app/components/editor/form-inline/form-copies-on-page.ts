import { useLayoutEffect, useSyncExternalStore } from "react";

const copiesByForm = new Map<string, Set<HTMLElement>>();
const listeners = new Set<() => void>();

function changed() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function firstCopy(key: string): HTMLElement | null {
  let first: HTMLElement | null = null;
  for (const copy of copiesByForm.get(key) ?? []) {
    if (!copy.isConnected) continue;
    if (
      !first ||
      first.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_PRECEDING
    ) {
      first = copy;
    }
  }
  return first;
}

export function formCopyKey(hostDocumentId: string | null, token: string) {
  return `${hostDocumentId ?? ""}\n${token}`;
}

export function useFirstCopyOfFormOnPage(
  key: string,
  element: HTMLElement | null,
): boolean | null {
  useLayoutEffect(() => {
    if (!element) return;
    let copies = copiesByForm.get(key);
    if (!copies) {
      copies = new Set();
      copiesByForm.set(key, copies);
    }
    copies.add(element);
    changed();
    return () => {
      copies.delete(element);
      if (copies.size === 0) copiesByForm.delete(key);
      changed();
    };
  }, [element, key]);
  const first = useSyncExternalStore(
    subscribe,
    () => firstCopy(key),
    () => null,
  );
  if (!element || !first) return null;
  return first === element;
}

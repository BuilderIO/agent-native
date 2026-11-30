import { useLayoutEffect, useSyncExternalStore } from "react";

const copiesByForm = new Map<string, Set<HTMLElement>>();
const listeners = new Set<() => void>();
let orderWatch: MutationObserver | null = null;

function changed() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function watchOrder(page: Node) {
  const copied = [...copiesByForm.values()].some((copies) => copies.size > 1);
  if (!copied) {
    orderWatch?.disconnect();
    orderWatch = null;
    return;
  }
  if (orderWatch) return;
  orderWatch = new MutationObserver(changed);
  orderWatch.observe(page, { childList: true, subtree: true });
}

export function firstCopyOfFormOnPage(key: string): HTMLElement | null {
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
    const page = element.ownerDocument.body;
    watchOrder(page);
    changed();
    return () => {
      copies.delete(element);
      if (copies.size === 0) copiesByForm.delete(key);
      watchOrder(page);
      changed();
    };
  }, [element, key]);
  const first = useSyncExternalStore(
    subscribe,
    () => firstCopyOfFormOnPage(key),
    () => null,
  );
  if (!element || !first) return null;
  return first === element;
}

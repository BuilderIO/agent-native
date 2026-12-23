import { useSyncExternalStore } from "react";

/**
 * How long a generated title stays published after it arrives. Chat lists
 * that read titles from the server show it until their next refresh catches
 * up, so the chat never flashes back to its first-message fallback title.
 */
export const GENERATED_CHAT_TITLE_HOLD_MS = 5_000;

/**
 * Chats this page is naming, by thread id: `null` while the title request is
 * in flight, then the generated title for a short hold.
 */
export type ChatTitleGenerations = ReadonlyMap<string, string | null>;

const EMPTY: ChatTitleGenerations = new Map();
let generations: ChatTitleGenerations = EMPTY;
const holds = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function update(threadId: string, value: string | null | undefined) {
  const next = new Map(generations);
  if (value === undefined) next.delete(threadId);
  else next.set(threadId, value);
  generations = next;
  for (const listener of listeners) listener();
}

function clearHold(threadId: string) {
  const hold = holds.get(threadId);
  if (hold !== undefined) clearTimeout(hold);
  holds.delete(threadId);
}

/** A title request for `threadId` started. */
export function startChatTitleGeneration(threadId: string): void {
  clearHold(threadId);
  update(threadId, null);
}

/**
 * The title request for `threadId` ended: with the generated title, or with
 * null when it failed or the title was not taken.
 */
export function finishChatTitleGeneration(
  threadId: string,
  title: string | null,
): void {
  clearHold(threadId);
  if (!title) {
    update(threadId, undefined);
    return;
  }
  update(threadId, title);
  holds.set(
    threadId,
    setTimeout(() => {
      holds.delete(threadId);
      update(threadId, undefined);
    }, GENERATED_CHAT_TITLE_HOLD_MS),
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The chats this page is naming right now, and titles that just arrived. */
export function useChatTitleGenerations(): ChatTitleGenerations {
  return useSyncExternalStore(
    subscribe,
    () => generations,
    () => EMPTY,
  );
}

/** Test-only: forget every generation and hold. */
export function resetChatTitleGenerationsForTests(): void {
  for (const hold of holds.values()) clearTimeout(hold);
  holds.clear();
  generations = EMPTY;
  listeners.clear();
}

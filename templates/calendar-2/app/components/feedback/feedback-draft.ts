import { useSyncExternalStore } from "react";

/**
 * In-memory feedback draft, kept for the lifetime of the running app, like an unsent feedback note.
 * Nothing here is persisted to disk, the server or any account; a reload starts a fresh draft.
 */
let draft = "";

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getFeedbackDraft(): string {
  return draft;
}

export function setFeedbackDraft(next: string): void {
  if (next === draft) return;
  draft = next;
  emit();
}

export function clearFeedbackDraft(): void {
  setFeedbackDraft("");
}

export function subscribeFeedbackDraft(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFeedbackDraft(): string {
  return useSyncExternalStore(
    subscribeFeedbackDraft,
    getFeedbackDraft,
    getFeedbackDraft,
  );
}

import { useSyncExternalStore } from "react";

/** "all" lists chats from Slack, Telegram and other channels too; "local" does not. */
export const CHAT_HISTORY_SOURCE_KEY = "dispatch.chat-history.source";
const CHANGED_EVENT = "dispatch:chat-history-source-changed";

export function readChatHistoryIncludesExternal(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(CHAT_HISTORY_SOURCE_KEY) === "all";
  } catch {
    // coercion-ok: localStorage is optional browser persistence.
    return false;
  }
}

/** Saves the choice and tells every chat list on the page to follow it. */
export function writeChatHistoryIncludesExternal(includeExternal: boolean) {
  try {
    localStorage.setItem(
      CHAT_HISTORY_SOURCE_KEY,
      includeExternal ? "all" : "local",
    );
  } catch {} // coercion-ok: localStorage is optional browser persistence.
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CHAT_HISTORY_SOURCE_KEY) listener();
  };
  window.addEventListener(CHANGED_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGED_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether chat lists include chats from other channels, in sync across the page. */
export function useChatHistoryIncludesExternal(): boolean {
  return useSyncExternalStore(
    subscribe,
    readChatHistoryIncludesExternal,
    () => false,
  );
}

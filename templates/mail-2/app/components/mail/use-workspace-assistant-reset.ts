import { useEffect, useState } from "react";

/**
 * A "start a new conversation" request can arrive while the Ask-AI dock is
 * closed or still fetching its chunk, so it cannot be a one-shot window event:
 * the listener that handles `agent-chat:new-chat` lives in the lazy chat
 * surface and does not exist yet. The request is kept in a small shared store
 * until the loaded dock consumes it and calls `acknowledgeNewConversation`.
 */
let pendingNewConversation = false;
const pendingNewConversationListeners = new Set<() => void>();

function publishPendingNewConversation(next: boolean) {
  if (pendingNewConversation === next) return;
  pendingNewConversation = next;
  for (const listener of pendingNewConversationListeners) listener();
}

export function requestNewConversation() {
  publishPendingNewConversation(true);
}

export function acknowledgeNewConversation() {
  publishPendingNewConversation(false);
}

// Kept for the controller's existing call shape; the dock now consumes the
// request through `usePendingNewConversation` once it has mounted.
export function useWorkspaceAssistantReset(_askAiOpen?: boolean) {
  return { requestNewConversation };
}

export function usePendingNewConversation() {
  const [pending, setPending] = useState(pendingNewConversation);

  useEffect(() => {
    const listener = () => setPending(pendingNewConversation);
    pendingNewConversationListeners.add(listener);
    setPending(pendingNewConversation);
    return () => {
      pendingNewConversationListeners.delete(listener);
    };
  }, []);

  return {
    pendingNewConversation: pending,
    acknowledgeNewConversation,
  };
}

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import {
  AGENT_CHAT_CONTEXT_STATE_KEY,
  clearAgentChatContext,
  getAgentChatContextState,
  refreshAgentChatContext,
  removeAgentChatContextItem,
  setAgentChatContextItem,
  subscribeAgentChatContext,
  type AgentChatContextItem,
  type AgentChatContextMutationOptions,
  type AgentChatContextSetOptions,
  type AgentChatContextState,
} from "./agent-chat.js";
import { useChangeVersions } from "./use-change-version.js";

export interface UseAgentChatContextResult extends AgentChatContextState {
  set(item: AgentChatContextSetOptions): void;
  remove(key: string): void;
  clear(options?: AgentChatContextMutationOptions): void;
  refresh(): Promise<AgentChatContextState>;
}

function withoutThreadItems(
  items: readonly AgentChatContextItem[],
): AgentChatContextItem[] {
  return items.filter((item) => !item.targetThreadId);
}

export function useAgentChatContext(enabled = true): UseAgentChatContextResult {
  const appStateVersion = useChangeVersions([
    `app-state:${AGENT_CHAT_CONTEXT_STATE_KEY}`,
    "app-state:*",
  ]);
  const state = useSyncExternalStore(
    subscribeAgentChatContext,
    getAgentChatContextState,
    getAgentChatContextState,
  );
  const items = useMemo(() => withoutThreadItems(state.items), [state.items]);

  useEffect(() => {
    if (!enabled) return;
    void refreshAgentChatContext();
  }, [appStateVersion, enabled]);

  const set = useCallback((item: AgentChatContextSetOptions) => {
    setAgentChatContextItem(item);
  }, []);

  const remove = useCallback((key: string) => {
    removeAgentChatContextItem(key);
  }, []);

  const clear = useCallback((options?: AgentChatContextMutationOptions) => {
    clearAgentChatContext(options);
  }, []);
  const refresh = useCallback(async () => {
    const refreshed = await refreshAgentChatContext();
    return {
      ...refreshed,
      items: withoutThreadItems(refreshed.items),
    };
  }, []);

  return {
    updatedAt: state.updatedAt,
    items,
    set,
    remove,
    clear,
    refresh,
  };
}

export type { AgentChatContextItem };

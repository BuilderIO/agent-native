import type { AgentNativeConfig } from "../config.js";
import { AGENT_THREAD_QUERY_PARAM } from "../shared/agent-sidebar-url.js";
import { injectedAgentNativeConfig } from "./app-config.js";

const LEGACY_CHAT_THREAD_QUERY_PARAMS = ["thread", "threadId"] as const;

/** The params that open a chat thread here; the app's own `appQueryParams` are never among them. */
export function chatThreadQueryParams(
  config: AgentNativeConfig = injectedAgentNativeConfig(),
): string[] {
  const reserved = new Set(config.appQueryParams ?? []);
  return [
    AGENT_THREAD_QUERY_PARAM,
    ...LEGACY_CHAT_THREAD_QUERY_PARAMS.filter((name) => !reserved.has(name)),
  ];
}

export function chatThreadIdFromSearch(
  search: string,
  config?: AgentNativeConfig,
): string | undefined {
  const params = new URLSearchParams(search);
  for (const name of chatThreadQueryParams(config)) {
    const value = params.get(name)?.trim();
    if (value) return value;
  }
  return undefined;
}

export function hasChatThreadDeepLink(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return chatThreadIdFromSearch(window.location.search) !== undefined;
  } catch {
    return false;
  }
}

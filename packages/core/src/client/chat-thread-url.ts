import { AGENT_THREAD_QUERY_PARAM } from "../shared/agent-sidebar-url.js";

export function hasChatThreadDeepLink(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get(AGENT_THREAD_QUERY_PARAM)?.trim());
  } catch {
    return false;
  }
}

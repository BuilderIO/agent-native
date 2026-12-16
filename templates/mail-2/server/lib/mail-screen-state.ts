import {
  findLastUsedBrowserTab,
  readAppState,
  readAppStateForCurrentTab,
  resolveCurrentRequestStateTab,
} from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";

/**
 * The browser tab whose tab-scoped screen state a request should read. A call
 * from a tab uses it directly; an agent or MCP call with no tab falls back to
 * the tab of this app the user used last, the same as view-screen. Without the
 * fallback the ambient `navigation` row is account-wide and no tab keeps it
 * current, so the sample mailbox the pane shows is invisible to the caller.
 */
export async function resolveMailScreenStateTabId(): Promise<string | null> {
  const currentTab = await resolveCurrentRequestStateTab();
  const ownerEmail = getRequestUserEmail();
  const lastUsedTab =
    currentTab.tabId === null && !currentTab.unavailable && ownerEmail
      ? await findLastUsedBrowserTab(ownerEmail)
      : null;
  return (
    currentTab.tabId ??
    (lastUsedTab?.kind === "last-used" ? lastUsedTab.tabId : null)
  );
}

/** Reads one tab-scoped screen state key for the current screen's tab. */
export async function readMailScreenState(
  key: string,
  options?: { fallbackToGlobal?: boolean },
): Promise<Record<string, unknown> | null> {
  const stateTabId = await resolveMailScreenStateTabId();
  if (stateTabId === null) return readAppStateForCurrentTab(key, options);
  const value = await readAppState(`${key}:${stateTabId}`);
  if (value !== null || options?.fallbackToGlobal !== true) return value;
  return readAppState(key);
}

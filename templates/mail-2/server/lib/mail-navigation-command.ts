import {
  appStateKeyForBrowserTab,
  findLastUsedBrowserTab,
  resolveCurrentRequestStateTab,
  withAuthorizedAgentNavigation,
  writeAppState,
} from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";

export async function writeMailNavigationCommand(
  navigation: Record<string, unknown>,
  authorized = false,
): Promise<boolean> {
  const currentTab = await resolveCurrentRequestStateTab();
  const currentTabId = currentTab.tabId ?? null;
  const ownerEmail = getRequestUserEmail();
  const lastUsedTab =
    currentTabId === null && !currentTab.unavailable && ownerEmail
      ? await findLastUsedBrowserTab(ownerEmail)
      : null;
  const tabId =
    currentTabId ??
    (lastUsedTab?.kind === "last-used" ? lastUsedTab.tabId : null);
  if (!tabId) return false;

  const write = () =>
    writeAppState(appStateKeyForBrowserTab("navigate", tabId), navigation);
  if (authorized) await withAuthorizedAgentNavigation(write);
  else await write();
  return true;
}

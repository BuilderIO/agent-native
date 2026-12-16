import type { AppSettingsNavigationSection } from "@agent-native/toolkit/app/settings/shell";
import {
  readSettingsReturnPath,
  rememberSettingsReturnPath,
} from "@agent-native/toolkit/app/settings/shell";

// The shell lists a tab as a page whose id is the tab id, lowercased with every
// run of other characters turned into a dash.
function settingsPageId(tabId: string): string {
  return tabId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The shell's own nav lists every framework page. Mail keeps its General page,
 * its own tabs and the MCP page, which has a Mail counterpart.
 */
export function buildMailSettingsNavigation(
  label: string,
  tabs: readonly { id: string }[],
): AppSettingsNavigationSection[] {
  const pageIds = [
    "app",
    "notifications",
    ...tabs.map((tab) => settingsPageId(tab.id)),
    "mcp",
  ];
  return [
    {
      id: "mail",
      label,
      items: pageIds.map((pageId) => ({
        id: pageId,
        type: "page" as const,
        pageId,
      })),
    },
  ];
}

/**
 * The shell's "Back to Mail" link resolves a router-relative path against the
 * app mount, so it must never be handed one that already carries `/mail-2`.
 * With nothing recorded (a direct visit to settings) Back lands on Mail home.
 */
export const MAIL_SETTINGS_FALLBACK_RETURN_PATH = "/home";

export function ensureSettingsReturnPath(): string {
  const recorded = readSettingsReturnPath();
  if (recorded) return recorded;
  rememberSettingsReturnPath(MAIL_SETTINGS_FALLBACK_RETURN_PATH);
  return MAIL_SETTINGS_FALLBACK_RETURN_PATH;
}

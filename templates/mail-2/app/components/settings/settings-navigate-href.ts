import { settingsPagePath } from "@agent-native/toolkit/app/settings/shell/routing";

/**
 * Settings rows that open another settings page must keep the sample query;
 * without it the sample inbox lands on the Gmail connection prompt.
 */
export function settingsNavigateHref(
  target: string,
  sub: string | null | undefined,
  search: string,
): string {
  const href = settingsPagePath(target, sub);
  return new URLSearchParams(search).get("sample") === "1"
    ? `${href}?sample=1`
    : href;
}

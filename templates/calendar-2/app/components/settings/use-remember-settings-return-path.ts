import { rememberSettingsReturnPath } from "@agent-native/toolkit/app/settings/shell";
import { useEffect } from "react";

import { isAddAccountPath } from "@/lib/calendar-add-account-return";

export function useRememberSettingsReturnPath(
  pathname: string,
  search: string,
  settingsRouteActive: boolean,
): void {
  useEffect(() => {
    if (!settingsRouteActive && !isAddAccountPath(pathname))
      rememberSettingsReturnPath(pathname, search);
  }, [pathname, search, settingsRouteActive]);
}

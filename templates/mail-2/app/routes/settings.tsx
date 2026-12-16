import { buildSettingsRoute } from "@agent-native/core/navigation";
import { Navigate, useLocation } from "react-router";

import { SettingsPage } from "../components/settings/MailSettingsRoutePage";
import messages from "../i18n/en-US";
import { isBareSettingsPath } from "../lib/settings-panel-path";

export function meta() {
  return [{ title: messages.settings.title }];
}

export default function SettingsRoute() {
  const { pathname, search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const legacyTab = params.get("tab")?.trim();
  if (legacyTab && isBareSettingsPath(pathname)) {
    const section = params.get("section")?.trim() || legacyTab;
    params.delete("tab");
    params.delete("section");
    return (
      <Navigate
        to={{
          pathname: buildSettingsRoute(section),
          search: params.size ? `?${params}` : "",
          hash,
        }}
        replace
      />
    );
  }
  if (isBareSettingsPath(pathname, search)) {
    params.set("panel", "settings");
    return <Navigate to={`/home?${params.toString()}`} replace />;
  }
  return <SettingsPage />;
}

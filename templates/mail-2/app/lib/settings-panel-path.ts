export const MAIL_SETTINGS_PANEL_PATH = "/home?panel=settings";

export function isBareSettingsPath(pathname: string, search = ""): boolean {
  const params = new URLSearchParams(search);
  if (params.has("tab") || params.has("section")) return false;
  return pathname.replace(/\/+$/, "").endsWith("/settings");
}
export const MAIL_ADD_ACCOUNTS_PATH = "/home?addAccounts=1";

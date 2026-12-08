export type AppStatus = "alpha" | "beta" | "preview";

export const DEFAULT_APP_STATUS: AppStatus = "alpha";

export const APP_STATUS: Record<string, AppStatus> = {
  clips: "beta",
  design: "alpha",
  slides: "alpha",
};

export function getAppStatus(appId: string | null | undefined): AppStatus {
  if (!appId) return DEFAULT_APP_STATUS;
  return APP_STATUS[appId.trim().toLowerCase()] ?? DEFAULT_APP_STATUS;
}

const WORKSPACE_LAUNCH_APPS = new Set([
  "mail",
  "calendar",
  "content",
  "chat",
  "clips",
  "design",
  "dispatch",
]);

export function getWorkspaceAppStatus(appId: string): AppStatus | undefined {
  const id = appId.trim().toLowerCase();
  if (!WORKSPACE_LAUNCH_APPS.has(id)) return "preview";
  return getAppStatus(id) === "beta" ? "beta" : undefined;
}

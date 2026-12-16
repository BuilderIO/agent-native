export type AssistantAccessPlatform = "android" | "desktop" | "ios";

export type AssistantAccessCommand =
  | "activate"
  | "deactivate"
  | "desktop-guidance";

export type LocalAssistantAccessState = {
  enabled: boolean;
};

export const INITIAL_LOCAL_ASSISTANT_ACCESS_STATE: LocalAssistantAccessState = {
  enabled: false,
};

export function getAssistantAccessCommand(
  query: string,
  platform: AssistantAccessPlatform,
  state: LocalAssistantAccessState,
): AssistantAccessCommand | null {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return null;

  // No upgrade/plan surface: every assistant capability is simply available.

  const asksToActivate = normalizedQuery.includes("activate");
  const asksToDeactivate = normalizedQuery.includes("deactivate");
  const asksAboutAssistant =
    normalizedQuery.includes("assistant") || /\bai\b/.test(normalizedQuery);

  if (!asksToActivate && !asksToDeactivate && !asksAboutAssistant) {
    return null;
  }

  if (asksToDeactivate) {
    if (!state.enabled) return null;
    return platform === "desktop" ? "deactivate" : "desktop-guidance";
  }

  if (asksToActivate) {
    if (state.enabled) return null;
    return platform === "android" ? "desktop-guidance" : "activate";
  }

  if (state.enabled) {
    return platform === "desktop" ? "deactivate" : null;
  }

  return platform === "android" ? "desktop-guidance" : "activate";
}

export function setLocalAssistantAccessEnabled(
  state: LocalAssistantAccessState,
  enabled: boolean,
): LocalAssistantAccessState {
  return state.enabled === enabled ? state : { enabled };
}

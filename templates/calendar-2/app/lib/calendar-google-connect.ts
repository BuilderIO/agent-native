import { trackEvent } from "@agent-native/core/client/analytics";
import {
  startWorkspaceProviderOAuth,
  workspaceProviderOAuthUrl,
  type WorkspaceProviderOAuthOptions,
} from "@agent-native/core/client/integrations";

import {
  consumeAccountConnectPending,
  markAccountConnectPending,
} from "./calendar-account-connection-complete";

export type GoogleConsentStartOutcome = "ok" | "retry" | "not-configured";
export type GoogleConnectUnavailable = Exclude<GoogleConsentStartOutcome, "ok">;

export function googleConnectFailureCopy(
  t: (key: string) => string,
  outcome: GoogleConnectUnavailable | null | undefined,
): { title: string; hint: string } | null {
  if (outcome === "not-configured")
    return {
      title: t("calendarStudio.googleConnectNotConfigured"),
      hint: t("calendarStudio.googleConnectNotConfiguredHint"),
    };
  if (outcome === "retry")
    return {
      title: t("calendarStudio.googleConnectStartFailed"),
      hint: t("calendarStudio.googleConnectStartFailedHint"),
    };
  return null;
}

export function reconnectTargetOptions(
  connection: { accountEmail?: string | null } | null | undefined,
): { targetAccountEmail?: string } {
  const email = connection?.accountEmail?.trim();
  return email ? { targetAccountEmail: email } : {};
}

export async function probeGoogleConsentStart(
  url: string,
): Promise<GoogleConsentStartOutcome> {
  if (typeof window !== "undefined") {
    let sameOrigin = true;
    try {
      sameOrigin =
        new URL(url, window.location.href).origin === window.location.origin;
    } catch {
      sameOrigin = true;
    }
    if (!sameOrigin) return "ok";
  }
  try {
    const response = await fetch(url, {
      redirect: "manual",
      credentials: "same-origin",
    });
    if (response.type === "opaqueredirect" || response.status < 400)
      return "ok";
    return response.status === 503 ? "not-configured" : "retry";
  } catch {
    return "retry";
  }
}

export function googleCalendarConsentUrl(
  options: Omit<WorkspaceProviderOAuthOptions, "appId" | "onPopupBlocked">,
): string {
  return workspaceProviderOAuthUrl("google_calendar", {
    appId: "calendar-2",
    ...options,
  });
}

export async function googleCalendarConnectAvailability(
  options: Omit<WorkspaceProviderOAuthOptions, "appId" | "onPopupBlocked">,
  probe: typeof probeGoogleConsentStart = probeGoogleConsentStart,
): Promise<GoogleConsentStartOutcome> {
  return probe(googleCalendarConsentUrl(options));
}

export function startGoogleCalendarConnect(
  options: Omit<WorkspaceProviderOAuthOptions, "appId" | "onPopupBlocked"> & {},
  onPopupBlocked: () => void,
  start: typeof startWorkspaceProviderOAuth = startWorkspaceProviderOAuth,
): void {
  markAccountConnectPending();
  try {
    start("google_calendar", {
      appId: "calendar-2",
      ...options,
      onPopupBlocked: () => {
        consumeAccountConnectPending();
        onPopupBlocked();
      },
    });
    if (!options.targetAccountEmail) {
      trackEvent("launch_app_connect_started", { provider: "google_calendar" });
    }
  } catch (error) {
    consumeAccountConnectPending();
    throw error;
  }
}

export async function startGoogleCalendarConnectGuarded(
  options: Omit<WorkspaceProviderOAuthOptions, "appId" | "onPopupBlocked">,
  handlers: {
    onPopupBlocked: () => void;
    onUnavailable: (outcome: GoogleConnectUnavailable) => void;
  },
  deps: {
    start?: typeof startWorkspaceProviderOAuth;
    probe?: typeof googleCalendarConnectAvailability;
  } = {},
): Promise<void> {
  const outcome = await (deps.probe ?? googleCalendarConnectAvailability)(
    options,
  );
  if (outcome !== "ok") {
    handlers.onUnavailable(outcome);
    return;
  }
  startGoogleCalendarConnect(options, handlers.onPopupBlocked, deps.start);
}

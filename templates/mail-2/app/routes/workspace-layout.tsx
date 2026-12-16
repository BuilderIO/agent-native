import { configureTracking } from "@agent-native/core/client/analytics";
import {
  createAgentNativeQueryClient,
  useDbSync,
} from "@agent-native/core/client/hooks";
import { ModsProvider } from "@agent-native/toolkit/app/house/mods-provider";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Outlet, useLocation, useRouteLoaderData } from "react-router";

import "../components/experience/native-experience.css";
import { DemoModeProvider } from "../components/experience/DemoModeProvider";
import { MailExperienceProvider } from "../components/experience/MailExperienceProvider";
import { installEarlyGoToCapture } from "../components/mail/go-to-shortcut";
import { preloadMailWorkspace } from "../components/mail/LazyMailWorkspace";
import { MailAgentUrlCommands } from "../components/mail/MailAgentUrlCommands";
import { MailBootSkeleton } from "../components/mail/MailBootSkeleton";
import { MailCacheLifecycle } from "../components/mail/MailCacheLifecycle";
import { installEarlyCalendarCycleCapture } from "../components/mail/use-workspace-panel-navigation";
import { AppToolkitProvider } from "../components/ui/toolkit-provider";
import { MailLabsSync } from "../hooks/use-mail-labs-sync";
import {
  useAgentDraftSignal,
  useNavigationState,
} from "../hooks/use-navigation-state";
import { i18nCatalog } from "../i18n";
import { installApplicationStateSessionRecovery } from "../lib/application-state-session-recovery";
import {
  adoptStoredLocalePreference,
  signInLocaleBootstrapNeeded,
} from "../lib/localization-preference-bootstrap";
import { forgetCachedDraftsPagesOnDraftWrite } from "../lib/mail-drafts-cache";
import {
  forwardMailAgentMutationEvent,
  forwardMailDraftSharingChangedEvent,
  forwardMailInboxPushEvent,
  forwardMailPreferencesChangedEvent,
} from "../lib/mail-inbox-push-events";
import { readProvisionalMailViewer } from "../lib/mail-provisional-viewer";
import { mailTrackingOptions } from "../lib/mail-tracking";
import { mailSyncOptions } from "../lib/sync-invalidation";
import { TAB_ID } from "../lib/tab-id";
import type { loader } from "../root";

configureTracking(
  mailTrackingOptions(
    typeof window === "undefined" ? "" : window.location.pathname,
  ),
);
installEarlyGoToCapture();
installEarlyCalendarCycleCapture();

const MAIL_THEME_STORAGE_KEY = "mail-2:theme";

function isPrivateWorkspacePath(pathname: string) {
  return !pathname.startsWith("/shared/");
}

function DbSyncSetup() {
  const { pathname } = useLocation();
  const realtime = isPrivateWorkspacePath(pathname)
    ? { reason: "new mail" }
    : undefined;
  const qc = useQueryClient();
  useNavigationState();
  useAgentDraftSignal();
  useDbSync({
    ...mailSyncOptions(qc),
    ignoreSource: TAB_ID,
    ...(realtime ? { realtime } : {}),
    onEvent: (event) => {
      forgetCachedDraftsPagesOnDraftWrite(event);
      forwardMailInboxPushEvent(event);
      forwardMailAgentMutationEvent(event);
      forwardMailPreferencesChangedEvent(event);
      forwardMailDraftSharingChangedEvent(event);
    },
  });
  return null;
}

function revealCachedInboxWhileSessionLoads(): boolean {
  return readProvisionalMailViewer() !== null;
}

function ApplicationStateSessionRecovery() {
  useEffect(() => installApplicationStateSessionRecovery(), []);
  return null;
}

function SignInLocaleGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!signInLocaleBootstrapNeeded()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    void adoptStoredLocalePreference().finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return ready ? <>{children}</> : <MailBootSkeleton />;
}

function MailWorkspaceAppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();

  const rootData = useRouteLoaderData<typeof loader>("root");
  const referenceAllowed = rootData?.canUseReference === true;
  const isPublicPath = !isPrivateWorkspacePath(location.pathname);
  useEffect(() => {
    if (isPublicPath) return;
    void preloadMailWorkspace().catch((error) => {
      console.warn("[mail-2] unable to preload workspace chunk", error);
    });
  }, [isPublicPath]);
  if (isPublicPath) {
    return (
      <AppToolkitProvider>
        <AppProviders
          enableThemeFamily={referenceAllowed}
          queryClient={queryClient}
          isPublicPath={isPublicPath}
          themeAttribute={["class", "data-theme"]}
          themeStorageKey={MAIL_THEME_STORAGE_KEY}
          i18n={{ catalog: i18nCatalog }}
        >
          {children}
        </AppProviders>
      </AppToolkitProvider>
    );
  }
  return (
    <SignInLocaleGate>
      <AppProviders
        queryClient={queryClient}
        clientOnlyFallback={<MailBootSkeleton />}
        revealWhileLoading={revealCachedInboxWhileSessionLoads}
        themeAttribute={["class", "data-theme"]}
        themeStorageKey={MAIL_THEME_STORAGE_KEY}
        i18n={{ catalog: i18nCatalog }}
      >
        <AppToolkitProvider>
          <ApplicationStateSessionRecovery />
          <MailExperienceProvider>
            <ModsProvider appId="mail-2" pinnedOff={rootData?.modsOff === true}>
              <DbSyncSetup />
              <MailLabsSync />
              <DemoModeProvider>
                <MailAgentUrlCommands />
                <MailCacheLifecycle />
                {children}
              </DemoModeProvider>
            </ModsProvider>
          </MailExperienceProvider>
        </AppToolkitProvider>
      </AppProviders>
    </SignInLocaleGate>
  );
}

export const handle = { mailWorkspaceAppProviders: MailWorkspaceAppProviders };

export default function MailWorkspaceLayout() {
  return <Outlet />;
}

import { ActionQueryCacheGate } from "@agent-native/core/client/action-query-cache";
import {
  agentNativePath,
  frameworkRoutePrefix,
  isWorkspaceRuntime,
  resolveAppBasePath,
} from "@agent-native/core/client/api-path";
import {
  injectedAgentNativeAppId,
  injectedAgentNativeConfig,
} from "@agent-native/core/client/app-config";
import {
  AgentNativeI18nProvider,
  type AgentNativeI18nProviderProps,
} from "@agent-native/core/client/i18n";
import { isFirstRunOnboardingEnabled } from "@agent-native/core/client/onboarding/first-run-enabled";
import { AgentNativeRouteWarmup } from "@agent-native/core/client/route-warmup";
import {
  EMBEDDED_THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY_ATTRIBUTE,
  applyEmbeddedThemeUpdate,
  getUrlColorSchemeOverride,
  isTrustedEmbeddedThemeMessage,
  parseEmbeddedThemeUpdate,
  themeStorageKeyForApp,
  type ResolvedTheme,
} from "@agent-native/core/client/theme";
import { useThemeFamily } from "@agent-native/core/client/ui";
import { scheduleAfterPaint } from "@agent-native/core/client/use-after-paint";
import { useAgentEngineConfigured } from "@agent-native/core/client/use-agent-engine-configured";
import { useSession } from "@agent-native/core/client/use-session";
import { SettingsShortcut } from "@agent-native/core/client/use-settings-shortcut";
import {
  isHumanReadableDocumentTitle,
  normalizeDocumentTitle,
} from "@agent-native/core/shared/document-title";
import { getMcpAppWidgetEmbedBootScriptBody } from "@agent-native/core/shared/mcp-app-widget-embed";
import { getSsrBetaRedirectScriptBody } from "@agent-native/core/shared/ssr-beta-redirect";
import { getSsrSessionBootstrapScriptBody } from "@agent-native/core/shared/ssr-session-bootstrap";
import { SsrSessionBootstrapContext } from "@agent-native/core/shared/ssr-session-bootstrap-slot";
import { Toaster } from "@agent-native/toolkit/ui/sonner";
import { TooltipProvider } from "@agent-native/toolkit/ui/tooltip";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { ThemeProvider, type Attribute, useTheme } from "next-themes";
import React, {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useInRouterContext } from "react-router";

import { RequireSession } from "../auth/RequireSession.js";
import {
  McpApprovalReviewGate,
  McpApprovalReviewSkeleton,
} from "../mcp-approval/McpApprovalReview.js";
import { getFirstRunFirstPaintScriptBody } from "../onboarding/first-run-first-paint.js";
import { FirstRunOnboardingStartupGate } from "../onboarding/first-run-startup-gate.js";
import {
  AppShellSkeleton,
  type AppShellSkeletonLayout,
} from "../shared/AppShellSkeleton.js";
import { ClientOnly } from "../shared/ClientOnly.js";
import { ConsentBanner } from "../shared/ConsentBanner.js";
import { EnvironmentBadge } from "../shared/EnvironmentBadge.js";
import { RouteTransitionIndicator } from "../shared/RouteTransitionIndicator.js";
import { RuntimeConfigNotice } from "../shared/RuntimeConfigNotice.js";
import {
  UnsupportedDeviceGate,
  type UnsupportedDeviceGateProps,
} from "../shared/UnsupportedDeviceGate.js";
import { WriteFailureToaster } from "../shared/WriteFailureToaster.js";
import { BuilderSignupStartupGate } from "./BuilderSignupActivation.js";

declare const __AGENT_NATIVE_APP_CONFIG__: Parameters<
  typeof isFirstRunOnboardingEnabled
>[1];
import {
  HostedThemeChoiceContext,
  type HostedThemeChoice,
} from "./theme-choice.js";
import {
  THEME_FAMILY_PENDING_ATTRIBUTE,
  THEME_FAMILY_PREPAINT_STYLE,
  themeFamilyPrepaintScript,
} from "./theme-family-prepaint.js";

export interface AppProvidersProps {
  queryClient: QueryClient;

  defaultTheme?: string;

  /** localStorage key for the theme preference; defaults to the app's own key. */
  themeStorageKey?: string;

  themeAttribute?: Attribute | Attribute[];

  tooltipDelayDuration?: number;

  toaster?: React.ReactNode | null;

  disableThemeTransitions?: boolean;

  disableWebMcp?: boolean;

  webMcpExcludeActionNames?: readonly string[];

  showEnvironmentBadge?: boolean;

  i18n?: Omit<AgentNativeI18nProviderProps, "children"> | false;

  isPublicPath?: boolean;

  automaticConsentPrompt?: boolean;

  clientOnlyFallback?: React.ReactNode;

  skeletonLayout?: AppShellSkeletonLayout;

  sessionBypass?: boolean;

  /** See `RequireSessionProps.signedOutHref`. */
  signedOutHref?: () => string | null;

  /** See `RequireSessionProps.revealWhileLoading`. */
  revealWhileLoading?: () => boolean;

  skipFirstRunOnboarding?: boolean;

  /** Opt in to the app-specific, consented Builder signup experiment. */
  builderSignupExperiment?: string;
  /**
   * Exact hostnames where that experiment runs; elsewhere the startup gate
   * makes no request. Omit to run it on every host.
   */
  builderSignupHostedHosts?: readonly string[];
  /** App-owned first-run surface, rendered only after positive eligibility. */
  firstRunOnboarding?: React.ReactNode;

  /**
   * Replaces the app with a hand-off notice on touch screens smaller than an
   * iPad. It sits outside the session gate so a phone never signs in just to
   * be turned away, and applies under `sessionBypass`; omit it where the app
   * renders inside a host, whose pane width says nothing about the device.
   */
  unsupportedDevice?: Omit<UnsupportedDeviceGateProps, "children">;

  /**
   * False when the app is mounted inside another app's document (an
   * in-process host). The app then leaves `<html>`, `document.title` and the
   * document head alone: no next-themes class/color-scheme on the root
   * element, no title guard, no early boot scripts. The host applies the
   * theme by toggling `.dark` on the mount node instead.
   */
  ownsDocument?: boolean;

  enableThemeFamily?: boolean;

  holdThemeFamilyUntilResolved?: boolean;

  documentTitleFallback?: string;

  children: React.ReactNode;
}

const DEFAULT_TOASTER = (
  <Toaster
    richColors
    position="bottom-left"
    offset={{ bottom: 44, left: 32 }}
    mobileOffset={{ bottom: 44, left: 16 }}
  />
);

function EarlyBetaRedirectScript() {
  return (
    <script
      data-agent-native-beta-redirect="1"
      dangerouslySetInnerHTML={{
        __html: getSsrBetaRedirectScriptBody(
          agentNativePath("/_agent-native/auth/session"),
          frameworkRoutePrefix(),
        ),
      }}
    />
  );
}

// Marks <html> as an MCP App widget before the server-rendered skeleton below
// paints, so the widget never flashes the app's own sidebar.
function McpAppWidgetBootScript() {
  const workspaceRuntime = isWorkspaceRuntime();
  // Workspace mount metadata is available to the inline browser script.
  return (
    <script
      data-agent-native-mcp-widget-boot="1"
      dangerouslySetInnerHTML={{
        __html: getMcpAppWidgetEmbedBootScriptBody(
          workspaceRuntime ? undefined : resolveAppBasePath(),
          workspaceRuntime,
        ),
      }}
    />
  );
}

// Before the server-rendered skeleton paints, so a first-paint home never
// shows to someone about to see the role question.
function FirstRunFirstPaintScript() {
  return (
    <script
      data-agent-native-first-run-first-paint="1"
      dangerouslySetInnerHTML={{ __html: getFirstRunFirstPaintScriptBody() }}
    />
  );
}

function EarlySessionBootstrapScript() {
  const sessionPath = agentNativePath("/_agent-native/auth/session");
  // The document handler starts this read again from the top of <head>, where
  // no stylesheet holds it back; this copy then finds it started and returns.
  // It stays for any other handler, and so hydration finds the same tree.
  useContext(SsrSessionBootstrapContext)?.(sessionPath);
  return (
    <script
      data-agent-native-session-bootstrap="1"
      dangerouslySetInnerHTML={{
        __html: getSsrSessionBootstrapScriptBody(sessionPath),
      }}
    />
  );
}

function AccountThemeFamilyPrepaintHold() {
  return (
    <>
      <script
        data-agent-native-theme-family-hold="1"
        dangerouslySetInnerHTML={{ __html: themeFamilyPrepaintScript() }}
      />
      <style>{THEME_FAMILY_PREPAINT_STYLE}</style>
    </>
  );
}

function ReleaseThemeFamilyHoldForSessionState() {
  const { status: sessionStatus } = useSession();
  const { status: themeFamilyStatus } = useThemeFamily();

  useLayoutEffect(() => {
    if (
      themeFamilyStatus !== "loading" ||
      sessionStatus === "unauthenticated" ||
      sessionStatus === "unavailable" ||
      sessionStatus === "signing-out"
    ) {
      document.documentElement.removeAttribute(THEME_FAMILY_PENDING_ATTRIBUTE);
    }
  }, [sessionStatus, themeFamilyStatus]);

  return null;
}

function RoutedAppEnhancements({
  settingsShortcut,
}: {
  settingsShortcut: boolean;
}) {
  const isInRouter = useInRouterContext();
  if (!isInRouter) return null;

  return (
    <>
      <AgentNativeRouteWarmup />
      <RouteTransitionIndicator />
      {settingsShortcut ? <SettingsShortcut /> : null}
    </>
  );
}

type WebMcpRegistration = ReturnType<
  (typeof import("@agent-native/core/client/webmcp"))["createAgentNativeServerActionWebMcpRegistration"]
>;
type WebMcpModule = typeof import("@agent-native/core/client/webmcp");

let webMcpModulePromise: Promise<WebMcpModule> | null = null;

function loadWebMcpModule(): Promise<WebMcpModule> {
  return (webMcpModulePromise ??= import("@agent-native/core/client/webmcp"));
}

function AgentNativeWebMcpRegistration({
  excludeActionNames,
}: {
  excludeActionNames?: readonly string[];
}) {
  const excludeActionNamesKey = JSON.stringify(excludeActionNames ?? []);

  useEffect(() => {
    // sessionBypass surfaces are token-authenticated MCP embeds; their host
    // may call tools immediately, so registration must not wait out the
    // paint-aligned window — only the cookie-session-gated variant defers.
    // Ownership is local to this effect: two coexisting surfaces each stop
    // only the registration they created.
    let disposed = false;
    let registration: WebMcpRegistration | null = null;
    void loadWebMcpModule()
      .then(({ createAgentNativeServerActionWebMcpRegistration }) => {
        if (disposed) return;
        registration = createAgentNativeServerActionWebMcpRegistration({
          excludeActionNames,
        });
        void registration.start().catch(() => {
          // WebMCP is progressive enhancement. Session expiry or a transient
          // manifest failure must not prevent the authenticated app from
          // loading.
        });
      })
      .catch(() => {
        // A failed optional WebMCP chunk must not delay the app shell.
      });
    return () => {
      disposed = true;
      registration?.stop();
    };
  }, [excludeActionNamesKey]);
  return null;
}

function SessionGatedAgentNativeWebMcpRegistration({
  excludeActionNames,
}: {
  excludeActionNames?: readonly string[];
}) {
  const { status } = useSession();
  const registrationRef = useRef<WebMcpRegistration | null>(null);
  const registrationExcludeActionNamesKeyRef = useRef<string | null>(null);
  const excludeActionNamesKey = JSON.stringify(excludeActionNames ?? []);
  useEffect(() => {
    // The manifest route requires a session, so registration starts only on
    // a confirmed session: a signed-out visitor (first visit, expired cookie)
    // never logs the manifest 401, and a still-loading or unreadable session
    // waits for the next status change (focus invalidation, session retry,
    // auth arrival) instead of firing a request that is expected to fail.
    // Previously an unavailable session registered anyway ("best-effort");
    // that traded a known-bad manifest fetch for zero benefit.
    if (status === "unauthenticated" || status === "signing-out") {
      registrationRef.current?.stop();
      registrationRef.current = null;
      registrationExcludeActionNamesKeyRef.current = null;
      return;
    }
    if (
      status !== "authenticated" ||
      (registrationRef.current &&
        registrationExcludeActionNamesKeyRef.current === excludeActionNamesKey)
    ) {
      return;
    }
    registrationRef.current?.stop();
    registrationRef.current = null;
    registrationExcludeActionNamesKeyRef.current = null;
    let disposed = false;
    const cancel = scheduleAfterPaint(() => {
      void loadWebMcpModule()
        .then(({ createAgentNativeServerActionWebMcpRegistration }) => {
          if (disposed) return;
          const registration = createAgentNativeServerActionWebMcpRegistration({
            excludeActionNames,
          });
          void registration.start().catch(() => {
            // WebMCP is progressive enhancement. Session expiry or a transient
            // manifest failure must not prevent the authenticated app from
            // loading.
          });
          registrationRef.current = registration;
          registrationExcludeActionNamesKeyRef.current = excludeActionNamesKey;
        })
        .catch(() => {
          // A failed optional WebMCP chunk must not delay the app shell.
        });
    });
    return () => {
      disposed = true;
      cancel();
    };
    // Unmount stops exactly the registration this surface created, whether
    // it started or is still scheduled.
  }, [status, excludeActionNamesKey]);
  useEffect(
    () => () => {
      registrationRef.current?.stop();
      registrationRef.current = null;
      registrationExcludeActionNamesKeyRef.current = null;
    },
    [],
  );
  return null;
}

export function AgentNativeWebMcpActionRegistration({
  requireSession = false,
  excludeActionNames,
}: {
  requireSession?: boolean;
  excludeActionNames?: readonly string[];
} = {}) {
  if (requireSession) {
    return (
      <SessionGatedAgentNativeWebMcpRegistration
        excludeActionNames={excludeActionNames}
      />
    );
  }
  return (
    <AgentNativeWebMcpRegistration excludeActionNames={excludeActionNames} />
  );
}

function readDocumentTitleFallback(): string {
  const selectors = [
    'meta[name="application-name"]',
    'meta[name="apple-mobile-web-app-title"]',
    'meta[property="og:site_name"]',
  ];
  const metadataTitle = selectors
    .map(
      (selector) =>
        document.querySelector<HTMLMetaElement>(selector)?.content ?? "",
    )
    .find((title) => isHumanReadableDocumentTitle(title));
  return normalizeDocumentTitle(metadataTitle, "Agent-Native");
}

type StoredThemeRead =
  | { readable: true; value: string | null }
  | { readable: false };

function readStoredTheme(key: string): StoredThemeRead {
  try {
    return { readable: true, value: window.localStorage.getItem(key) };
  } catch (error) {
    console.warn(`Couldn't read the saved theme under "${key}".`, error);
    return { readable: false };
  }
}

function writeStoredTheme(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch (error) {
    console.warn(`Couldn't save the theme under "${key}".`, error);
  }
}

function EmbeddedThemeSync({
  storageKey,
  initialUrlTheme,
  onInitialUrlThemeApplied,
  children,
}: {
  storageKey: string;
  initialUrlTheme?: ResolvedTheme | undefined;
  onInitialUrlThemeApplied?: (() => void) | undefined;
  children: React.ReactNode;
}) {
  const { theme, setTheme } = useTheme();
  const [hostedFrom, setHostedFrom] = useState<{
    savedChoice: string | undefined;
  } | null>(null);
  const themeRef = useRef(theme);
  const hostVarNamesRef = useRef(new Set<string>());

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const applyUpdate = useCallback(
    (update: ReturnType<typeof parseEmbeddedThemeUpdate>) => {
      if (!update) return;
      applyEmbeddedThemeUpdate(document.documentElement, update);
      for (const name of Object.keys(update.vars ?? {})) {
        hostVarNamesRef.current.add(name);
      }
      setHostedFrom((current) => current ?? { savedChoice: themeRef.current });
      const savedChoice = readStoredTheme(storageKey);
      setTheme(update.theme);
      if (savedChoice.readable) writeStoredTheme(storageKey, savedChoice.value);
    },
    [setTheme, storageKey],
  );

  const hosted = useMemo<HostedThemeChoice | null>(
    () =>
      hostedFrom
        ? {
            savedChoice: hostedFrom.savedChoice,
            release: () => {
              const root = document.documentElement;
              for (const name of hostVarNamesRef.current) {
                root.style.removeProperty(name);
              }
              hostVarNamesRef.current.clear();
              setHostedFrom(null);
            },
          }
        : null,
    [hostedFrom],
  );

  useEffect(() => {
    if (!initialUrlTheme) return;
    applyUpdate({ theme: initialUrlTheme });
    onInitialUrlThemeApplied?.();
  }, [applyUpdate, initialUrlTheme, onInitialUrlThemeApplied]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedEmbeddedThemeMessage(event)) return;
      applyUpdate(parseEmbeddedThemeUpdate(event.data));
    };

    const onThemeChange = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      applyUpdate(parseEmbeddedThemeUpdate(event.detail));
    };

    window.addEventListener("message", onMessage);
    window.addEventListener(EMBEDDED_THEME_CHANGE_EVENT, onThemeChange);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener(EMBEDDED_THEME_CHANGE_EVENT, onThemeChange);
    };
  }, [applyUpdate]);

  return (
    <HostedThemeChoiceContext.Provider value={hosted}>
      {children}
    </HostedThemeChoiceContext.Provider>
  );
}

function StartupThemeKeySync({ storageKey }: { storageKey: string }) {
  const { theme } = useTheme();

  useEffect(() => {
    const startupKey = document.documentElement.getAttribute(
      THEME_STORAGE_KEY_ATTRIBUTE,
    );
    if (!startupKey || startupKey === storageKey) return;
    const saved = readStoredTheme(storageKey);
    if (!saved.readable || saved.value === null) return;
    const startup = readStoredTheme(startupKey);
    if (startup.readable && startup.value === saved.value) return;
    writeStoredTheme(startupKey, saved.value);
  }, [storageKey, theme]);

  return null;
}

function DocumentTitleGuard({ fallbackTitle }: { fallbackTitle?: string }) {
  const initialTitleRef = useRef<string | null>(null);
  if (initialTitleRef.current === null && typeof document !== "undefined") {
    const initialTitle = document.title.trim();
    if (isHumanReadableDocumentTitle(initialTitle)) {
      initialTitleRef.current = initialTitle;
    }
  }

  useEffect(() => {
    let lastKnownTitle = normalizeDocumentTitle(
      initialTitleRef.current ?? fallbackTitle ?? readDocumentTitleFallback(),
      fallbackTitle ?? "Agent-Native",
    );

    const repairTitle = () => {
      const currentTitle = document.title.trim();
      if (isHumanReadableDocumentTitle(currentTitle)) {
        lastKnownTitle = currentTitle;
        return;
      }
      const nextTitle = normalizeDocumentTitle(lastKnownTitle, "Agent-Native");
      if (currentTitle !== nextTitle) document.title = nextTitle;
    };

    repairTitle();
    const observer = new MutationObserver(repairTitle);
    observer.observe(document.head, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [fallbackTitle]);

  return null;
}

function AgentEngineReadinessBootstrap() {
  useAgentEngineConfigured();
  return null;
}

const ThemeFamilySync = React.lazy(() => import("./ThemeFamilySync.js"));

const LazyAgentRunAwareness = React.lazy(() =>
  import("../chat/run-awareness/AgentRunAwareness.js").then((module) => ({
    default: module.AgentRunAwareness,
  })),
);

function AgentRunAwareness({ persistUnread }: { persistUnread?: boolean }) {
  return (
    <React.Suspense fallback={null}>
      <LazyAgentRunAwareness persistUnread={persistUnread} />
    </React.Suspense>
  );
}

/**
 * An MCP approval review the URL names replaces the app. It sits outside the
 * device gate, so a phone can decide, and outside first-run onboarding, so a
 * new user can decide before setting up the app.
 */
function McpApprovalReviewBoundary({
  appName,
  themeFamily,
  children,
}: {
  appName: string | undefined;
  themeFamily: boolean;
  children: React.ReactNode;
}) {
  const name = appName ?? readDocumentTitleFallback();
  return (
    <McpApprovalReviewGate
      appName={name}
      wrap={(review) => (
        <RequireSession fallback={<McpApprovalReviewSkeleton appName={name} />}>
          {themeFamily ? (
            <React.Suspense fallback={null}>
              <ThemeFamilySync />
            </React.Suspense>
          ) : null}
          {review}
        </RequireSession>
      )}
    >
      {children}
    </McpApprovalReviewGate>
  );
}

// Under ClientOnly the script is created by the client, where it never runs
// and React 19 logs an error for it; the document's head script applies the theme.
const CLIENT_ONLY_THEME_SCRIPT_PROPS = { type: "application/json" } as const;

function ProvidersInner({
  queryClient,
  defaultTheme = "system",
  themeStorageKey,
  themeAttribute = "class",
  tooltipDelayDuration,
  toaster = DEFAULT_TOASTER,
  disableThemeTransitions = true,
  disableWebMcp,
  webMcpExcludeActionNames,
  sessionBypass,
  holdThemeFamilyUntilResolved = false,
  i18n,
  documentTitleFallback,
  showProductionEnvironmentBadge,
  showEnvironmentBadge,
  settingsShortcut,
  ownsDocument = true,
  automaticConsentPrompt = true,
  clientOnly = false,
  children,
}: {
  ownsDocument?: boolean;
  automaticConsentPrompt?: boolean;
  clientOnly?: boolean;
  queryClient: QueryClient;
  defaultTheme?: string;
  themeStorageKey?: string;
  themeAttribute?: Attribute | Attribute[];
  tooltipDelayDuration?: number;
  toaster?: React.ReactNode | null;
  disableThemeTransitions?: boolean;
  disableWebMcp: boolean;
  webMcpExcludeActionNames?: readonly string[];
  sessionBypass: boolean;
  holdThemeFamilyUntilResolved?: boolean;
  i18n?: Omit<AgentNativeI18nProviderProps, "children"> | false;
  documentTitleFallback?: string;
  showProductionEnvironmentBadge: boolean;
  showEnvironmentBadge: boolean;
  settingsShortcut: boolean;
  children: React.ReactNode;
}) {
  // The toaster shares the app's locale but must remain outside session gates.
  const appContent = (
    <>
      {children}
      {ownsDocument ? (
        <ConsentBanner automaticPrompt={automaticConsentPrompt} />
      ) : null}
      <WriteFailureToaster />
      {toaster}
      <RuntimeConfigNotice />
      {showEnvironmentBadge ? (
        <EnvironmentBadge showProduction={showProductionEnvironmentBadge} />
      ) : null}
    </>
  );
  const localizedChildren =
    i18n === false ? (
      appContent
    ) : (
      <AgentNativeI18nProvider {...(i18n ?? {})}>
        {appContent}
      </AgentNativeI18nProvider>
    );

  const resolvedThemeStorageKey =
    themeStorageKey ?? themeStorageKeyForApp(injectedAgentNativeAppId());
  const [pendingInitialUrlTheme, setPendingInitialUrlTheme] = useState<
    ResolvedTheme | undefined
  >(() => getUrlColorSchemeOverride() ?? undefined);
  const clearPendingInitialUrlTheme = useCallback(() => {
    setPendingInitialUrlTheme(undefined);
  }, []);

  const content = (
    <TooltipProvider delayDuration={tooltipDelayDuration}>
      {holdThemeFamilyUntilResolved ? (
        <ReleaseThemeFamilyHoldForSessionState />
      ) : null}
      {!disableWebMcp && (
        <AgentNativeWebMcpActionRegistration
          requireSession={!sessionBypass}
          excludeActionNames={webMcpExcludeActionNames}
        />
      )}
      {localizedChildren}
      {ownsDocument ? (
        <DocumentTitleGuard fallbackTitle={documentTitleFallback} />
      ) : null}
      <RoutedAppEnhancements settingsShortcut={settingsShortcut} />
    </TooltipProvider>
  );

  return (
    <QueryClientProvider client={queryClient}>
      {ownsDocument ? (
        <ThemeProvider
          attribute={themeAttribute}
          defaultTheme={defaultTheme}
          forcedTheme={pendingInitialUrlTheme}
          storageKey={resolvedThemeStorageKey}
          enableSystem
          disableTransitionOnChange={disableThemeTransitions}
          scriptProps={clientOnly ? CLIENT_ONLY_THEME_SCRIPT_PROPS : undefined}
        >
          <EmbeddedThemeSync
            storageKey={resolvedThemeStorageKey}
            initialUrlTheme={pendingInitialUrlTheme}
            onInitialUrlThemeApplied={clearPendingInitialUrlTheme}
          >
            <StartupThemeKeySync storageKey={resolvedThemeStorageKey} />
            {content}
          </EmbeddedThemeSync>
        </ThemeProvider>
      ) : (
        content
      )}
    </QueryClientProvider>
  );
}

function publicPathI18n(
  i18n: AppProvidersProps["i18n"],
): AppProvidersProps["i18n"] {
  if (i18n === false || i18n?.persistPreference !== undefined) return i18n;
  return { ...(i18n ?? {}), persistPreference: false };
}

export function AppProviders({
  queryClient,
  isPublicPath = false,
  automaticConsentPrompt,
  clientOnlyFallback,
  skeletonLayout,
  sessionBypass = false,
  signedOutHref,
  revealWhileLoading,
  skipFirstRunOnboarding = false,
  builderSignupExperiment,
  builderSignupHostedHosts,
  firstRunOnboarding,
  unsupportedDevice,
  disableWebMcp = false,
  webMcpExcludeActionNames,
  showEnvironmentBadge = false,
  defaultTheme,
  themeStorageKey,
  themeAttribute,
  tooltipDelayDuration,
  toaster,
  disableThemeTransitions,
  i18n,
  documentTitleFallback,
  ownsDocument = true,
  enableThemeFamily = true,
  holdThemeFamilyUntilResolved: holdThemeFamilyUntilResolvedOverride,
  children,
}: AppProvidersProps) {
  const fallback = clientOnlyFallback ?? (
    <AppShellSkeleton layout={skeletonLayout} />
  );

  if (isPublicPath) {
    return (
      <ProvidersInner
        queryClient={queryClient}
        defaultTheme={defaultTheme}
        themeStorageKey={themeStorageKey}
        themeAttribute={themeAttribute}
        tooltipDelayDuration={tooltipDelayDuration}
        toaster={toaster}
        disableThemeTransitions={disableThemeTransitions}
        disableWebMcp={disableWebMcp}
        webMcpExcludeActionNames={webMcpExcludeActionNames}
        sessionBypass={sessionBypass}
        i18n={publicPathI18n(i18n)}
        documentTitleFallback={documentTitleFallback}
        showProductionEnvironmentBadge={false}
        showEnvironmentBadge={showEnvironmentBadge}
        settingsShortcut={false}
        ownsDocument={ownsDocument}
        holdThemeFamilyUntilResolved={false}
      >
        {children}
      </ProvidersInner>
    );
  }

  const accountThemeFamilyDefaults =
    holdThemeFamilyUntilResolvedOverride ??
    Object.keys(
      injectedAgentNativeConfig().themeFamily?.accountDefaultsByEmailDomain ??
        {},
    ).length > 0;
  const holdThemeFamilyUntilResolved =
    accountThemeFamilyDefaults &&
    ownsDocument &&
    enableThemeFamily &&
    !sessionBypass &&
    !unsupportedDevice;

  const sessionGated = (
    <RequireSession
      bypass={sessionBypass}
      fallback={fallback}
      signedOutHref={signedOutHref}
      revealWhileLoading={revealWhileLoading}
    >
      {sessionBypass ? (
        <>
          {ownsDocument ? <AgentRunAwareness persistUnread={false} /> : null}
          {children}
        </>
      ) : (
        <>
          {ownsDocument ? <AgentRunAwareness /> : null}
          {ownsDocument && enableThemeFamily ? (
            <React.Suspense fallback={null}>
              <ThemeFamilySync />
            </React.Suspense>
          ) : null}
          <AgentEngineReadinessBootstrap />
          {builderSignupExperiment ? (
            <BuilderSignupStartupGate
              experimentId={builderSignupExperiment}
              hostedHosts={builderSignupHostedHosts}
              suppressSurface={skipFirstRunOnboarding}
              cover={fallback}
              appSurface={firstRunOnboarding}
            >
              {children}
            </BuilderSignupStartupGate>
          ) : (
            <FirstRunOnboardingStartupGate
              suppressSurface={skipFirstRunOnboarding}
              cover={fallback}
              appSurface={firstRunOnboarding}
            >
              {children}
            </FirstRunOnboardingStartupGate>
          )}
        </>
      )}
    </RequireSession>
  );

  const deviceGated = unsupportedDevice ? (
    <UnsupportedDeviceGate {...unsupportedDevice}>
      {sessionGated}
    </UnsupportedDeviceGate>
  ) : (
    sessionGated
  );

  // A token-authenticated embed or an app inside another app's document
  // never shows a review: neither is the reader's own top-level page.
  const gated =
    sessionBypass || !ownsDocument ? (
      deviceGated
    ) : (
      <McpApprovalReviewBoundary
        appName={documentTitleFallback}
        themeFamily={enableThemeFamily}
      >
        {deviceGated}
      </McpApprovalReviewBoundary>
    );

  return (
    <>
      {ownsDocument ? <McpAppWidgetBootScript /> : null}
      {holdThemeFamilyUntilResolved ? <AccountThemeFamilyPrepaintHold /> : null}
      {ownsDocument && !sessionBypass && (
        <>
          <EarlySessionBootstrapScript />
          <EarlyBetaRedirectScript />
          {isFirstRunOnboardingEnabled(
            (import.meta.env as
              | Record<string, string | boolean | undefined>
              | undefined) ?? {},
            typeof __AGENT_NATIVE_APP_CONFIG__ === "undefined"
              ? {}
              : __AGENT_NATIVE_APP_CONFIG__,
          ) && !skipFirstRunOnboarding ? (
            <FirstRunFirstPaintScript />
          ) : null}
        </>
      )}
      <ClientOnly fallback={fallback}>
        <ProvidersInner
          queryClient={queryClient}
          defaultTheme={defaultTheme}
          themeStorageKey={themeStorageKey}
          themeAttribute={themeAttribute}
          tooltipDelayDuration={tooltipDelayDuration}
          toaster={toaster}
          disableThemeTransitions={disableThemeTransitions}
          disableWebMcp={disableWebMcp}
          webMcpExcludeActionNames={webMcpExcludeActionNames}
          sessionBypass={sessionBypass}
          i18n={i18n}
          documentTitleFallback={documentTitleFallback}
          showProductionEnvironmentBadge={!sessionBypass}
          showEnvironmentBadge={showEnvironmentBadge}
          settingsShortcut={!sessionBypass}
          ownsDocument={ownsDocument}
          automaticConsentPrompt={automaticConsentPrompt}
          clientOnly
          holdThemeFamilyUntilResolved={holdThemeFamilyUntilResolved}
        >
          {sessionBypass ? (
            gated
          ) : (
            // Outside RequireSession on purpose: inside it, a signed-out session
            // unmounts the gate before it can clear the stored results.
            <ActionQueryCacheGate>{gated}</ActionQueryCacheGate>
          )}
        </ProvidersInner>
      </ClientOnly>
    </>
  );
}

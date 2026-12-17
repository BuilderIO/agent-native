import { modsPinnedOff } from "@agent-native/toolkit/app/house/experience-mods";
import { ModsProvider } from "@agent-native/toolkit/app/house/mods-provider";
import { configureTracking } from "@agent-native/core/client/analytics";
import { agentNativePath, appPath } from "@agent-native/core/client/api-path";
import { injectedAgentNativeAppId } from "@agent-native/core/client/app-config";
import {
  useDbSync,
  createAgentNativeQueryClient,
  getBrowserTabId,
} from "@agent-native/core/client/hooks";
import {
  AgentNativeI18nProvider,
  getLocaleInitScript,
} from "@agent-native/core/client/i18n";
import {
  EMBEDDED_THEME_CHANGE_EVENT,
  applyEmbeddedThemeUpdate,
  getThemeInitScript,
  parseEmbeddedThemeUpdate,
  themeStorageKeyForApp,
  type NormalizedEmbeddedThemeUpdate,
  type ResolvedTheme,
} from "@agent-native/core/client/theme";
import { SsrSessionBootstrapContext } from "@agent-native/core/shared/ssr-session-bootstrap-slot";
import { URLSync } from "@agent-native/toolkit/app/chat/agent-sidebar-url-sync";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { isSettingsPathname } from "@agent-native/toolkit/app/settings/shell";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import { lazy, Suspense, useContext, useEffect, useRef, useState } from "react";
import {
  useRouteLoaderData,
  type ShouldRevalidateFunction,
} from "react-router";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useMatches,
} from "react-router";
import type { LinksFunction } from "react-router";

import { PublicSystemAppearance } from "@/components/PublicSystemAppearance";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { CalendarLabsSync } from "@/hooks/use-calendar-labs-sync";
import { APP_TITLE } from "@/lib/app-config";
import { calendarSyncOptions } from "@/lib/calendar-event-read-invalidation";
import {
  getCalendarInterfaceThemeInitScript,
  isCalendarInterfaceTheme,
  writeCalendarInterfaceThemeCookie,
} from "@/lib/calendar-interface-theme";
import { getCalendarThemeInitScript } from "@/lib/calendar-theme";
import {
  getColorSchemeOverrideInitScript,
  isTrustedEmbeddedThemeMessage,
  parseColorSchemeParam,
  parseEmbeddedThemeChangeDetail,
} from "@/lib/card-theme";
import { CALENDAR_FIRST_PAINT_SKELETON } from "@/lib/first-paint-skeleton";
import { calendarClientOnlyFallback } from "@/lib/first-paint-skeleton-fallback";
import { InitialLocation } from "@/lib/initial-location";

import { CalendarRouteCommandMenuBoundary } from "./components/CalendarRouteCommandMenuBoundary";
import { calendarLocales, i18nCatalog } from "./i18n";

import stylesheet from "./global.css?url";
import themeTokens from "./theme/base.css?url";

declare const __AGENT_NATIVE_BUILD_ID__: string;
declare const __CALENDAR_SOURCE_SHA__: string;

configureTracking({
  contentCapture: false,
  llmConnectionStatus: false,
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "calendar-2",
  }),
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
  { rel: "stylesheet", href: themeTokens },
];

const THEME_INIT_SCRIPT = `${getThemeInitScript()}\n${getColorSchemeOverrideInitScript()}\n${getCalendarInterfaceThemeInitScript()}\n${getCalendarThemeInitScript()}`;
const CARD_THEME_SCRIPT_PROPS = { type: "application/json" } as const;
const LOCALE_INIT_SCRIPT = getLocaleInitScript({
  supportedLocales: calendarLocales,
});

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="agent-native-app-source-sha"
          content={__CALENDAR_SOURCE_SHA__}
        />
        <meta
          name="agent-native-build-sha"
          content={__AGENT_NATIVE_BUILD_ID__}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT,
          }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <meta name="apple-mobile-web-app-title" content={APP_TITLE} />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function DbSyncSetup() {
  const queryClient = useQueryClient();
  // The event read is a live provider scan, so the sync layer only refetches it
  // for a change that can touch the calendar; see the predicate's own notes.
  useDbSync({
    ...calendarSyncOptions(queryClient, getBrowserTabId),
  });
  return null;
}

// Keeps the pre-paint cookie mirror current from whichever control changed the
// theme: the command menu, a keyboard shortcut, or the settings radios.
function CalendarInterfaceThemeCookie() {
  const { theme } = useTheme();
  useEffect(() => {
    if (!isCalendarInterfaceTheme(theme)) return;
    writeCalendarInterfaceThemeCookie(theme);
  }, [theme]);
  return null;
}

export function AppContent() {
  const pathname = useLocation().pathname;
  const calendarStudioOwnsCommandMenu =
    pathname === "/home" || isSettingsPathname(pathname);
  return (
    <>
      <URLSync
        browserTabId={getBrowserTabId()}
        queryKeys={["eventId", "date", "view", "q"]}
      />
      <CalendarRouteCommandMenuBoundary
        studioOwnsMenu={calendarStudioOwnsCommandMenu}
      />
      <Outlet />
    </>
  );
}

export function CardRoot() {
  useContext(SsrSessionBootstrapContext)?.(
    agentNativePath("/_agent-native/auth/session"),
  );
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();
  const urlColorScheme = parseColorSchemeParam(location.search);
  const [liveHostTheme, setLiveHostTheme] = useState<{
    urlColorScheme: ResolvedTheme | null;
    theme: ResolvedTheme;
  } | null>(null);
  const hostVarNamesRef = useRef(new Set<string>());
  const hostTheme =
    liveHostTheme?.urlColorScheme === urlColorScheme
      ? liveHostTheme.theme
      : urlColorScheme;
  const storageKey = themeStorageKeyForApp(injectedAgentNativeAppId());

  useEffect(() => {
    const hostVarNames = hostVarNamesRef.current;
    const applyUpdate = (update: NormalizedEmbeddedThemeUpdate | null) => {
      if (!update) return;
      applyEmbeddedThemeUpdate(document.documentElement, update);
      for (const name of Object.keys(update.vars ?? {})) {
        hostVarNames.add(name);
      }
      setLiveHostTheme({ urlColorScheme, theme: update.theme });
    };

    const onMessage = (event: MessageEvent) => {
      if (!isTrustedEmbeddedThemeMessage(event)) return;
      applyUpdate(parseEmbeddedThemeUpdate(event.data));
    };

    const onThemeChange = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      applyUpdate(parseEmbeddedThemeChangeDetail(event.detail));
    };

    window.addEventListener("message", onMessage);
    window.addEventListener(EMBEDDED_THEME_CHANGE_EVENT, onThemeChange);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener(EMBEDDED_THEME_CHANGE_EVENT, onThemeChange);
      const root = document.documentElement;
      for (const name of hostVarNames) {
        root.style.removeProperty(name);
      }
      hostVarNames.clear();
    };
  }, [urlColorScheme]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute={["class", "data-theme"]}
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
        forcedTheme={hostTheme ?? undefined}
        scriptProps={CARD_THEME_SCRIPT_PROPS}
        storageKey={storageKey}
      >
        <AgentNativeI18nProvider catalog={i18nCatalog}>
          <AppToolkitProvider>
            <Outlet />
          </AppToolkitProvider>
        </AgentNativeI18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default function Root() {
  return useLocation().pathname.startsWith("/card/") ? (
    <CardRoot />
  ) : (
    <AppRoot />
  );
}

function AppRoot() {
  const rootData = useRouteLoaderData<typeof loader>("root");
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();
  const initialLocationKey = useRef(location.key);
  const hasNavigated = useRef(false);
  if (location.key !== initialLocationKey.current) hasNavigated.current = true;
  const pathname = location.pathname;
  const clientOnlyFallback = calendarClientOnlyFallback(pathname);
  const isPublicBookingPath =
    pathname.startsWith("/booking/manage/") ||
    pathname.startsWith("/schedule/");
  const isPublicPath = isPublicBookingPath;

  const studioMounted = useMatches().some(
    (match) => match.id === "routes/studio-shell",
  );

  const providers = (
    <AppProviders
      enableThemeFamily={false}
      queryClient={queryClient}
      defaultTheme="system"
      themeAttribute={["class", "data-theme"]}
      skeletonLayout={CALENDAR_FIRST_PAINT_SKELETON}
      clientOnlyFallback={clientOnlyFallback}
      isPublicPath={isPublicPath}
      i18n={{ catalog: i18nCatalog, persistPreference: !isPublicPath }}
    >
      {isPublicPath ? (
        <Outlet />
      ) : (
        <>
          {!studioMounted && <DbSyncSetup />}
          <CalendarLabsSync />
          <CalendarInterfaceThemeCookie />
          <ModsProvider
            appId="calendar-2"
            pinnedOff={rootData?.modsOff === true}
          >
            <AppContent />
          </ModsProvider>
        </>
      )}
    </AppProviders>
  );

  return (
    <InitialLocation.Provider value={!hasNavigated.current}>
      <AppToolkitProvider>
        {isPublicBookingPath ? (
          <PublicSystemAppearance>{providers}</PublicSystemAppearance>
        ) : (
          providers
        )}
      </AppToolkitProvider>
    </InitialLocation.Provider>
  );
}

const SharedErrorBoundary = lazy(() =>
  import("@agent-native/toolkit/app/shared/ErrorBoundary").then((module) => ({
    default: module.ErrorBoundary,
  })),
);

export function ErrorBoundary() {
  return (
    <Suspense fallback={null}>
      <SharedErrorBoundary />
    </Suspense>
  );
}

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) =>
  !formMethod && currentUrl.origin === nextUrl.origin
    ? false
    : defaultShouldRevalidate;

export function loader() {
  return {
    modsOff: modsPinnedOff(),
  };
}

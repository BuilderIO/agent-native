import { configureTracking } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getLocaleInitScript } from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { callAction } from "@agent-native/core/client/use-action";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { dashboardIdFromEventLocation } from "@shared/dashboard-event-location";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";
import type { LinksFunction } from "react-router";

import { AuthProvider } from "@/components/auth/AuthProvider";
import { SqlQuerySnapshotSessionBridge } from "@/components/auth/SqlQuerySnapshotSessionBridge";
import "@/lib/register-analysis-result-renderer";
import { ProviderCorpusJobNotifier } from "@/components/ProviderCorpusJobNotifier";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { notifyProviderCorpusJobSyncEvent } from "@/lib/provider-corpus-job-sync";
import { isSessionlessAnalyticsRoute } from "@/lib/sessionless-route";
import { TAB_ID } from "@/lib/tab-id";

import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { CommandPalette } from "./components/layout/CommandPalette";
import { Layout as AppLayout } from "./components/layout/Layout";
import { i18nCatalog } from "./i18n";
import { DashboardNameDraftRouterBridge } from "./pages/adhoc/sql-dashboard/DashboardNameDrafts";

import stylesheet from "./global.css?url";
configureTracking({
  getDefaultProps: (_name, properties) => {
    const { pathname, search } = window.location;
    const dashboardId = dashboardIdFromEventLocation(
      pathname,
      `${pathname}${search}`,
    );
    return {
      ...properties,
      app: "agent-native-analytics",
      ...(dashboardId ? { dashboard_id: dashboardId } : {}),
    };
  },
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

const THEME_INIT_SCRIPT = getThemeInitScript("dark", true);
const LOCALE_INIT_SCRIPT = getLocaleInitScript();

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <meta name="theme-color" content="#F59E0B" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Analytics" />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <link rel="apple-touch-icon" href={appPath("/icon-180.svg")} />
        <Meta />
        <Links />
      </head>
      <body>
        <DashboardNameDraftRouterBridge />
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function DbSyncBridge() {
  const queryClient = useQueryClient();
  useDbSync({
    queryClient,
    ignoreSource: TAB_ID,
    onEvent: notifyProviderCorpusJobSyncEvent,
    actionInvalidatePredicate: shouldInvalidateAnalyticsQueryForAction,
    suppressActionInvalidationFor: [
      "ensure-demo-dashboards",
      "manage-agent-engine",
    ],
  });
  return null;
}

export function shouldInvalidateAnalyticsQueryForAction(query: {
  queryKey: readonly unknown[];
}): boolean {
  const [scope, name] = query.queryKey;
  if (
    (scope === "data" && name === "sql-dashboard") ||
    scope === "sql-chart" ||
    scope === "sql-dashboards-sidebar" ||
    scope === "analyses-sidebar" ||
    scope === "extensions"
  ) {
    return false;
  }
  if (scope === "action" && name === "provider-corpus-jobs") return false;
  return true;
}

function DemoDashboardInstaller() {
  useEffect(() => {
    void callAction("ensure-demo-dashboards", {}).catch((err) => {
      console.warn("[analytics] demo dashboard install failed", err);
    });
  }, []);

  return null;
}

export default function Root() {
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();

  const isPublicPath = isSessionlessAnalyticsRoute(
    location.pathname,
    location.search,
  );

  if (isPublicPath) {
    return (
      <AppToolkitProvider>
        <AppProviders
          queryClient={queryClient}
          isPublicPath
          defaultTheme="dark"
          toaster={null}
          i18n={{ catalog: i18nCatalog }}
        >
          <Outlet />
        </AppProviders>
      </AppToolkitProvider>
    );
  }

  return (
    <AppToolkitProvider>
      <SqlQuerySnapshotSessionBridge />
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="assistant"
        defaultTheme="dark"
        toaster={null}
        i18n={{ catalog: i18nCatalog }}
      >
        <DbSyncBridge />
        <Toaster />
        <Sonner position="bottom-left" />
        <AuthProvider>
          <DemoDashboardInstaller />
          <ProviderCorpusJobNotifier />
          <CommandPalette />
          <AppLayout>
            <Outlet />
          </AppLayout>
        </AuthProvider>
      </AppProviders>
    </AppToolkitProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";

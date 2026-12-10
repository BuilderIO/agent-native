import {
  configureTracking,
  trackEvent,
} from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getLocaleInitScript, useT } from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import {
  Layout as AppLayout,
  RequireDispatchAccess,
} from "@agent-native/dispatch/components";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import {
  IconDownload,
  IconHierarchy2,
  IconSun,
  IconMoon,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from "react-router";
import type { LinksFunction } from "react-router";
import { Toaster } from "sonner";

import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { useNavigationState } from "@/hooks/use-navigation-state";

import changelog from "../CHANGELOG.md?raw";
import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { BuilderWorkspaceNotice } from "./builder-workspace-notice";
import { dispatchExtensions, dispatchOverlay } from "./dispatch-extensions";
import { i18nCatalog } from "./i18n";
import { isStandalonePublicPath } from "./public-paths";

import stylesheet from "./global.css?url";

configureTracking({
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-dispatch",
  }),
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

const THEME_INIT_SCRIPT = getThemeInitScript();
const LOCALE_INIT_SCRIPT = getLocaleInitScript();

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-app-theme="dispatch" suppressHydrationWarning>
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
        <meta name="theme-color" content="#0f172a" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Dispatch" />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <link rel="apple-touch-icon" href={appPath("/icon-180.svg")} />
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

const TAB_ID = getBrowserTabId();

function DbSyncSetup() {
  const qc = useQueryClient();
  useNavigationState(dispatchExtensions);
  useDbSync({
    queryClient: qc,
    queryKeys: [
      "list-dispatch-overview",
      "list-destinations",
      "list-linked-identities",
      "list-dispatch-approvals",
      "list-dispatch-audit",
      "list-dispatch-usage-metrics",
      "list-agent-thread-sources",
      "search-agent-threads",
      "get-agent-thread-debug",
      "list-mcp-app-access",
      "get-dispatch-settings",
      "list-connected-agents",
      "list-vault-secrets",
      "list-vault-grants",
      "list-vault-requests",
      "list-vault-audit",
      "list-workspace-resources",
      "list-workspace-resource-grants",
      "list-workspace-apps",
      "list-integrations-catalog",
      "list-workspace-connections",
      ...(dispatchExtensions.queryKeys ?? []),
    ],
    ignoreSource: TAB_ID,
  });
  useThreadDeepLink();
  return null;
}

function useThreadDeepLink() {
  const navigate = useNavigate();
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    const params = new URLSearchParams(window.location.search);
    const threadId = params.get("thread");
    if (!threadId) return;
    handled.current = true;

    params.delete("thread");
    void navigate(
      {
        pathname: "/chat",
        search: params.toString() ? `?${params.toString()}` : "",
        hash: window.location.hash,
      },
      {
        replace: true,
        state: {
          dispatchThread: {
            id: `${Date.now()}-${threadId}`,
            threadId,
          },
        },
      },
    );
  }, [navigate]);
}

function ThemeToggleItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useT();
  const isDark = resolvedTheme === "dark";
  return (
    <CommandMenu.Item
      onSelect={() => setTheme(isDark ? "light" : "dark")}
      keywords={["theme", "dark", "light", "mode"]}
    >
      {isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
      {t("root.toggleTheme")}
    </CommandMenu.Item>
  );
}

function PrivateAppContent() {
  return (
    <RequireDispatchAccess>
      <PrivateAppShell />
    </RequireDispatchAccess>
  );
}

function PrivateAppShell() {
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const commandMenuOpenRef = useRef(false);
  const [isDesktopApp, setIsDesktopApp] = useState(true);
  useEffect(() => {
    setIsDesktopApp(/Electron/i.test(navigator.userAgent));
  }, []);
  const extensions = useMemo(
    () => ({
      ...dispatchExtensions,
      utilityLinks: [
        ...(dispatchExtensions.utilityLinks ?? []),
        ...(isDesktopApp
          ? []
          : [
              {
                id: "desktop-app",
                label: t("desktopDownload.menuLabel"),
                href: appPath("/download"),
                icon: <IconDownload />,
              },
            ]),
      ],
    }),
    [isDesktopApp, t],
  );
  const openCommandMenu = useCallback(() => {
    if (!commandMenuOpenRef.current) {
      trackEvent("dispatch_command_menu_opened", {
        app_name: "dispatch",
        template_name: "dispatch",
      });
      commandMenuOpenRef.current = true;
    }
    setCmdkOpen(true);
  }, []);
  useCommandMenuShortcut(openCommandMenu);
  const handleCommandMenuOpenChange = useCallback(
    (open: boolean) => {
      if (open) openCommandMenu();
      else commandMenuOpenRef.current = false;
      setCmdkOpen(open);
    },
    [openCommandMenu],
  );
  return (
    <>
      <DbSyncSetup />
      <CommandMenu
        open={cmdkOpen}
        onOpenChange={handleCommandMenuOpenChange}
        changelog={changelog}
        changelogKey="dispatch"
      >
        <CommandMenu.Group heading={t("root.commandActions")}>
          {location.pathname === "/home" ||
          location.pathname === "/overview" ? (
            <CommandMenu.Item onSelect={() => navigate("/automations")}>
              {t("settings.openAutomations")}
            </CommandMenu.Item>
          ) : null}
          {location.pathname.startsWith("/automations") ? (
            <CommandMenu.Item onSelect={() => navigate("/destinations")}>
              {t("settings.openDelivery")}
            </CommandMenu.Item>
          ) : null}
          {location.pathname.startsWith("/destinations") ? (
            <CommandMenu.Item onSelect={() => navigate("/automations")}>
              {t("settings.openAutomations")}
            </CommandMenu.Item>
          ) : null}
          <CommandMenu.Item onSelect={() => navigate("/settings/agent")}>
            <IconHierarchy2 size={16} />
            {t("root.openAgent")}
          </CommandMenu.Item>
        </CommandMenu.Group>
        <CommandMenu.Group heading={t("root.commandAppearance")}>
          <ThemeToggleItem />
        </CommandMenu.Group>
      </CommandMenu>
      <AppLayout
        extensions={extensions}
        notice={<BuilderWorkspaceNotice />}
        agentPageHref="/settings/agent"
      >
        <Outlet />
      </AppLayout>
      {dispatchOverlay}
    </>
  );
}

export default function Root() {
  const location = useLocation();
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const isPublicPath = isStandalonePublicPath(location.pathname);
  return (
    <AppToolkitProvider>
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="launchpad"
        isPublicPath={isPublicPath}
        toaster={
          <Toaster
            richColors
            position="bottom-left"
            closeButton
            offset={{ bottom: 44, left: 32 }}
            mobileOffset={{ bottom: 44, left: 16 }}
          />
        }
        i18n={{ catalog: i18nCatalog }}
      >
        {isPublicPath ? <Outlet /> : <PrivateAppContent />}
      </AppProviders>
    </AppToolkitProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";

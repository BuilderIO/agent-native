import { navigateWithAgentChatViewTransition } from "@agent-native/core/client/agent-chat";
import { configureTracking } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { setClientAppState } from "@agent-native/core/client/application-state";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getLocaleInitScript, useT } from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { scrubLocationState } from "@agent-native/core/client/url-scrub";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import { IconHierarchy2, IconSun, IconMoon } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState } from "react";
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

import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { useNavigationState } from "@/hooks/use-navigation-state";
import { isFormsAskPath } from "@/lib/chat-route";
import { formsRoutePath } from "@/lib/form-builder-tabs";
import { TAB_ID } from "@/lib/tab-id";

import changelog from "../CHANGELOG.md?raw";
import "./lib/register-chat-renderers";
import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { i18nCatalog } from "./i18n";

import stylesheet from "./global.css?url";

configureTracking({
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-forms",
  }),
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

const THEME_INIT_SCRIPT_SELECTOR = "script[data-agent-native-theme-init]";
const LOCALE_INIT_SCRIPT_SELECTOR = "script[data-agent-native-locale-init]";

function getHydrationStableThemeInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      THEME_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getThemeInitScript();
}

function getHydrationStableLocaleInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      LOCALE_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getLocaleInitScript();
}

const THEME_INIT_SCRIPT = getHydrationStableThemeInitScript();
const LOCALE_INIT_SCRIPT = getHydrationStableLocaleInitScript();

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
          data-agent-native-theme-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <meta name="theme-color" content="#06B6D4" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Forms" />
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

function DbSyncSetup() {
  const qc = useQueryClient();
  useDbSync({
    queryClient: qc,
    queryKeys: ["forms", "responses", "settings", "env-status", "public-form"],
    ignoreSource: TAB_ID,
  });
  return null;
}

function NavigationStateSync() {
  useNavigationState();
  return null;
}

function UrlStateSync() {
  const location = useLocation();

  useEffect(() => {
    // Forms' agent reads no query values, so none are declared and all are
    // redacted.
    const value = scrubLocationState(location);
    const options = { keepalive: true, requestSource: TAB_ID };

    setClientAppState(`__url__:${TAB_ID}`, value, options).catch(() => {});
    setClientAppState("__url__", value, options).catch(() => {});
  }, [location.hash, location.pathname, location.search]);

  return null;
}

function safeLocalPath(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

function formsOpenPath(url: URL): string | null {
  if (url.origin !== window.location.origin) return null;
  if (!url.pathname.endsWith("/_agent-native/open")) return null;

  const explicitPath = safeLocalPath(url.searchParams.get("to"));
  if (explicitPath) return explicitPath;

  const view = url.searchParams.get("view");
  const formId = url.searchParams.get("formId") ?? url.searchParams.get("id");
  return formsRoutePath({
    view,
    formId,
    tab: url.searchParams.get("tab") ?? url.searchParams.get("activeTab"),
  });
}

function OpenLinkInterceptor() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const path = formsOpenPath(new URL(anchor.href));
      if (!path) return;

      event.preventDefault();
      navigateWithAgentChatViewTransition(navigate, path);
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [location.pathname, navigate]);

  return null;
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

function FormsCommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const formId = location.pathname.match(/^\/forms\/([^/]+)/)?.[1];
  const isResponsesRoute = location.pathname.endsWith("/responses");
  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      changelog={changelog}
      changelogKey="forms"
      chatStorageKey="forms"
    >
      <CommandMenu.Group heading={t("root.commandForms")}>
        {formId && !isResponsesRoute ? (
          <CommandMenu.Item
            onSelect={() => navigate(`/forms/${formId}/responses`)}
          >
            {t("header.responses")}
          </CommandMenu.Item>
        ) : null}
        {formId && isResponsesRoute ? (
          <CommandMenu.Item onSelect={() => navigate(`/forms/${formId}`)}>
            {t("header.form")}
          </CommandMenu.Item>
        ) : null}
        {isFormsAskPath(location.pathname) ? (
          <CommandMenu.Item onSelect={() => navigate("/forms")}>
            {t("navigation.allForms")}
          </CommandMenu.Item>
        ) : null}
        {!isFormsAskPath(location.pathname) && !formId ? (
          <CommandMenu.Item onSelect={() => navigate("/ask")}>
            {t("navigation.askForms")}
          </CommandMenu.Item>
        ) : null}
        <CommandMenu.Item onSelect={() => navigate("/settings/agent")}>
          <IconHierarchy2 size={16} />
          {t("root.openAgent")}
        </CommandMenu.Item>
      </CommandMenu.Group>
      <CommandMenu.Group heading={t("root.appearance")}>
        <ThemeToggleItem />
      </CommandMenu.Group>
    </CommandMenu>
  );
}

function PrivateAppContent() {
  const [cmdkOpen, setCmdkOpen] = useState(false);
  useCommandMenuShortcut(useCallback(() => setCmdkOpen(true), []));
  return (
    <>
      <DbSyncSetup />
      <NavigationStateSync />
      <UrlStateSync />
      <OpenLinkInterceptor />
      <FormsCommandMenu open={cmdkOpen} onOpenChange={setCmdkOpen} />
      <Outlet />
    </>
  );
}

export default function Root() {
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const location = useLocation();
  const isPublicPath =
    location.pathname === "/f" || location.pathname.startsWith("/f/");
  if (isPublicPath) {
    return (
      <AppToolkitProvider>
        <AppProviders
          queryClient={queryClient}
          isPublicPath={isPublicPath}
          i18n={{ catalog: i18nCatalog }}
        >
          <Outlet />
        </AppProviders>
      </AppToolkitProvider>
    );
  }

  return (
    <AppToolkitProvider>
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="assistant"
        i18n={{ catalog: i18nCatalog }}
      >
        <PrivateAppContent />
      </AppProviders>
    </AppToolkitProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";

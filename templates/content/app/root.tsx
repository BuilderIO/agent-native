import {
  agentNativePath,
  appBasePath,
  appPath,
} from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getEmbedAuthToken } from "@agent-native/core/client/host";
import {
  AgentNativeI18nProvider,
  getLocaleInitScript,
  type LocaleCode,
  type LocaleMessages,
  type LocalizationPreference,
  useT,
} from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { useSession } from "@agent-native/core/client/use-session";
import { resolveLocaleFromRequest } from "@agent-native/core/server";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { useCommandMenuShortcut } from "@agent-native/toolkit/app/shared";
import { RouteTransitionIndicator } from "@agent-native/toolkit/app/shared";
import { buildContentPublicDocumentPath } from "@shared/agent-readable";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLoaderData,
  useLocation,
  useRouteLoaderData,
} from "react-router";
import type {
  LinksFunction,
  LoaderFunctionArgs,
  ShouldRevalidateFunctionArgs,
} from "react-router";

import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { TooltipProvider } from "@/components/ui/tooltip";

import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { ContentCommandMenu } from "./components/ContentCommandMenu";
import { ContentErrorBoundaryBody } from "./components/ContentErrorBoundary";
import { CONTENT_STARTUP_SIDEBAR_SCRIPT } from "./components/layout/content-layout";
import { ContentStartupShell } from "./components/layout/ContentStartupShell";
import { LocalFolderLiveSync } from "./components/LocalFolderLiveSync";
import { useDbSync } from "./hooks/use-db-sync";
import { useNavigationState } from "./hooks/use-navigation-state";
import { i18nCatalog } from "./i18n";
import { CONTENT_COMMAND_MENU_OPEN_EVENT } from "./lib/content-command-menu";
import { registerContentDatabaseQueryDefaults } from "./lib/content-database-query-cache";
import { startLoadReads } from "./lib/content-landing";
import { startContentTracking } from "./lib/content-tracking";
import { CONTENT_STARTUP_PAGE_ICON_ROW_SCRIPT } from "./lib/page-icon-row-hint";
import { startupPageReadScript } from "./lib/page-open-reads";
import { CONTENT_STARTUP_PAGE_HINTS_SCRIPT } from "./lib/page-startup-hints";
import {
  isPageViewRoute,
  loadsPageView,
  syncPageViewApi,
} from "./lib/page-view-api";
import { installWorkingCopyOpenRequests } from "./lib/working-copies";

import stylesheet from "./global.css?url";
import katexStylesheet from "katex/dist/katex.min.css?url";
installWorkingCopyOpenRequests();
if (loadsPageView()) {
  syncPageViewApi(true);
} else {
  startContentTracking();
}

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
  { rel: "stylesheet", href: katexStylesheet },
];

interface RootLoaderData {
  locale: LocaleCode;
  preference: LocalizationPreference;
  dir: "ltr" | "rtl";
  messages: LocaleMessages;
}

export async function loader({
  request,
}: LoaderFunctionArgs): Promise<RootLoaderData> {
  const resolved = resolveLocaleFromRequest({ request });
  const messages =
    ((await i18nCatalog.loadMessages?.(resolved.locale)) as
      | LocaleMessages
      | null
      | undefined) ?? i18nCatalog.messages;
  return {
    locale: resolved.locale,
    preference: resolved.preference,
    dir: resolved.dir,
    messages,
  };
}

export function shouldRevalidate({
  defaultShouldRevalidate,
  formMethod,
}: ShouldRevalidateFunctionArgs) {
  return formMethod ? defaultShouldRevalidate : false;
}

const THEME_INIT_SCRIPT = getThemeInitScript("system", true);

function appPathname(pathname: string): string {
  const basePath = appBasePath();
  return basePath && pathname.startsWith(`${basePath}/`)
    ? pathname.slice(basePath.length)
    : pathname;
}

export function isContentEditorPath(pathname: string): boolean {
  return /^\/page\/[^/]+\/?$/.test(appPathname(pathname));
}

export function isContentSuggestionReviewPath(pathname: string): boolean {
  return /^\/suggestions\/[^/]+\/?$/.test(appPathname(pathname));
}

export function computeSessionBypass(pathname: string): boolean {
  return (
    (isContentEditorPath(pathname) ||
      isContentSuggestionReviewPath(pathname)) &&
    Boolean(getEmbedAuthToken())
  );
}

// A signed-out visitor on a page's editor link goes to the page's public view
// rather than sign-in. That view shows a public page, and sends everyone else
// on to sign-in with this link, query and hash included, as the way back.
export function signedOutPublicViewHref(): string | null {
  const { pathname, search, hash } = window.location;
  const id = /^\/page\/([^/]+)\/?$/.exec(appPathname(pathname))?.[1];
  return id
    ? `${appBasePath()}${buildContentPublicDocumentPath(id)}${search}${hash}`
    : null;
}

// The startup shell draws before the i18n provider exists, so it reads its
// copy straight from the locale messages the loader sent.
function rootMessage(messages: LocaleMessages, key: string): string | null {
  const root = messages.root;
  if (!root || typeof root !== "object") return null;
  const value = (root as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

const LazyAgentSidebar = lazy(async () => {
  const { AgentSidebar } =
    await import("@agent-native/toolkit/app/chat/AgentSidebar");
  return { default: AgentSidebar };
});

const DEFAULT_LOADER_DATA: RootLoaderData = {
  locale: "en-US",
  preference: { locale: "system" },
  dir: "ltr",
  messages: i18nCatalog.messages,
};

export function Layout({ children }: { children: React.ReactNode }) {
  const loaderData =
    useRouteLoaderData<typeof loader>("root") ?? DEFAULT_LOADER_DATA;
  const localeInitScript = getLocaleInitScript({
    locale: loaderData.locale,
    preference: loaderData.preference,
  });

  return (
    <html
      lang={loaderData.locale}
      dir={loaderData.dir}
      data-locale={loaderData.locale}
      suppressHydrationWarning
    >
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
          dangerouslySetInnerHTML={{ __html: localeInitScript }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              CONTENT_STARTUP_SIDEBAR_SCRIPT +
              CONTENT_STARTUP_PAGE_ICON_ROW_SCRIPT +
              CONTENT_STARTUP_PAGE_HINTS_SCRIPT,
          }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: startupPageReadScript(
              agentNativePath("/_agent-native/actions/get-page-open-read"),
              appBasePath(),
            ),
          }}
        />
        <meta name="theme-color" content="#10B981" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Content" />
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

function AppSetup() {
  useDbSync();
  useNavigationState();
  return <LocalFolderLiveSync />;
}

// The agent sidebar loads only for a signed-in reader. A visitor without an
// account has no model to chat with, so they get the page alone.
function PublicAgentShell({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const t = useT();
  const { status } = useSession();

  useEffect(() => setMounted(true), []);

  const content = <>{children}</>;

  if (!mounted || status !== "authenticated") {
    return (
      <div className="flex min-w-0 flex-1 h-screen overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-auto">
          {content}
        </div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-w-0 flex-1 h-screen overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col overflow-auto">
            {content}
          </div>
        </div>
      }
    >
      <LazyAgentSidebar
        position="right"
        defaultOpen={false}
        defaultSidebarWidth={420}
        emptyStateText={t("chat.publicEmptyState")}
        suggestions={[
          t("chat.publicSuggestionSummary"),
          t("chat.publicSuggestionTakeaways"),
          t("chat.publicSuggestionActionPlan"),
        ]}
      >
        {content}
      </LazyAgentSidebar>
    </Suspense>
  );
}

function shouldHandleEditorCommandMenuShortcut(event: KeyboardEvent) {
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (!target?.closest(".content-editor")) return true;

  const selection = window.getSelection();
  return (
    !selection || selection.isCollapsed || selection.toString().length === 0
  );
}

export default function Root() {
  const [queryClient] = useState(() => {
    const client = createAgentNativeQueryClient();
    registerContentDatabaseQueryDefaults(client);
    return client;
  });
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const commandTrigger = useRef<HTMLElement | null>(null);
  const location = useLocation();
  const loaderData = useLoaderData<typeof loader>();
  const onPageView = isPageViewRoute(location.pathname);
  // Set while rendering, before the routes below, so no request of theirs
  // reaches the API on a page view and all of them can once the window
  // leaves one.
  syncPageViewApi(onPageView);
  useEffect(() => {
    if (!onPageView) startContentTracking();
  }, [onPageView]);
  useEffect(() => {
    startLoadReads(queryClient, location);
    // Only the load itself; later navigations start their own reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useCommandMenuShortcut(
    useCallback(() => {
      commandTrigger.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setCmdkOpen(true);
    }, []),
    {
      allowContentEditable: true,
      shouldHandleContentEditable: shouldHandleEditorCommandMenuShortcut,
    },
  );
  useEffect(() => {
    const handleOpen = (event: Event) => {
      commandTrigger.current =
        (event as CustomEvent<{ returnFocusTo?: HTMLElement }>).detail
          ?.returnFocusTo ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      setCmdkOpen(true);
    };
    window.addEventListener(CONTENT_COMMAND_MENU_OPEN_EVENT, handleOpen);
    return () =>
      window.removeEventListener(CONTENT_COMMAND_MENU_OPEN_EVENT, handleOpen);
  }, []);
  const handleCommandMenuCloseAutoFocus = useCallback((event: Event) => {
    const target = commandTrigger.current;
    if (!target?.isConnected) return;
    event.preventDefault();
    commandTrigger.current = null;
    target.focus();
  }, []);

  const hasNoChat = location.pathname.startsWith("/form/");
  const isPublicPath = location.pathname.startsWith("/p/") || hasNoChat;

  const contentToaster = <Sonner closeButton position="bottom-left" />;

  // A page shown in a chat belongs to the chat, not to a visit to Content:
  // it mounts no session, consent, runtime notice or WebMCP, and the API
  // and analytics stay off while it shows.
  if (onPageView) {
    return (
      <AppToolkitProvider>
        <QueryClientProvider client={queryClient}>
          <AgentNativeI18nProvider
            catalog={i18nCatalog}
            initialLocale={loaderData.locale}
            initialPreference={loaderData.preference}
            initialMessages={loaderData.messages}
            persistPreference={false}
          >
            <TooltipProvider>
              <Outlet />
              <Toaster />
              {contentToaster}
            </TooltipProvider>
          </AgentNativeI18nProvider>
        </QueryClientProvider>
      </AppToolkitProvider>
    );
  }

  if (isPublicPath) {
    return (
      <AppToolkitProvider>
        <AppProviders
          queryClient={queryClient}
          isPublicPath={isPublicPath}
          disableThemeTransitions={false}
          toaster={contentToaster}
          i18n={{
            catalog: i18nCatalog,
            initialLocale: loaderData.locale,
            initialPreference: loaderData.preference,
            initialMessages: loaderData.messages,
            persistPreference: false,
          }}
        >
          <Toaster />
          {hasNoChat ? (
            <Outlet />
          ) : (
            <PublicAgentShell>
              <Outlet />
            </PublicAgentShell>
          )}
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
        sessionBypass={computeSessionBypass(location.pathname)}
        signedOutHref={signedOutPublicViewHref}
        clientOnlyFallback={
          <ContentStartupShell
            pathname={location.pathname}
            label={
              rootMessage(loaderData.messages, "loadingContent") ??
              rootMessage(i18nCatalog.messages, "loadingContent") ??
              ""
            }
          />
        }
        disableThemeTransitions={false}
        toaster={contentToaster}
        i18n={{
          catalog: i18nCatalog,
          initialLocale: loaderData.locale,
          initialPreference: loaderData.preference,
          initialMessages: loaderData.messages,
        }}
      >
        <AppSetup />
        <Toaster />
        <RouteTransitionIndicator />
        <ContentCommandMenu
          open={cmdkOpen}
          onOpenChange={setCmdkOpen}
          onCloseAutoFocus={handleCommandMenuCloseAutoFocus}
        />
        <Outlet />
      </AppProviders>
    </AppToolkitProvider>
  );
}

export function ErrorBoundary() {
  return <ContentErrorBoundaryBody />;
}

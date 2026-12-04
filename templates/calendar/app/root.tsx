import { configureTracking } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getEmbedAuthToken } from "@agent-native/core/client/host";
import {
  getLocaleInitScript,
  type LocaleCode,
  type LocaleMessages,
  type LocalizationPreference,
} from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { resolveLocaleFromRequest } from "@agent-native/core/server";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { AppShellSkeleton } from "@agent-native/toolkit/app/shared";
import { lazy, Suspense, useState } from "react";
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
import { Toaster } from "sonner";

import { AppToolkitProvider } from "@/components/ui/toolkit-provider";

import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { i18nCatalog } from "./i18n";

import stylesheet from "./global.css?url";
configureTracking({
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-calendar",
  }),
});

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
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

const THEME_INIT_SCRIPT = getThemeInitScript();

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
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        <meta name="theme-color" content="#00B5FF" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Calendar" />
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

function isPublicBookingPath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return (
    /^\/book\/[^/]+(?:\/[^/]+)?$/.test(p) ||
    /^\/meet\/[^/]+\/[^/]+$/.test(p) ||
    /^\/booking\/manage\/[^/]+$/.test(p)
  );
}

function isAgentNativeDesktop(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /AgentNativeDesktop/i.test(navigator.userAgent)
  );
}

const LazyPrivateAppContent = lazy(() =>
  import("./PrivateAppContent.js").then((module) => ({
    default: module.PrivateAppContent,
  })),
);

/**
 * Bypass requires an actual embed credential, not just the `embedded=1`
 * display flag: the Electron desktop shell opens every app tab with that
 * flag and no token, and a bare-flag bypass sent those signed-out tabs
 * straight into an infinite 401 poll instead of sign-in.
 */
export function computeSessionBypass(): boolean {
  return Boolean(getEmbedAuthToken());
}

export default function Root() {
  const [queryClient] = useState(() =>
    createAgentNativeQueryClient({
      defaultOptions: {
        queries: {
          // Chrome gets one focus refresh because external calendar events can
          // change without a DB sync event (e.g. delayed Google webhooks).
          // Desktop already has the shell's focus-aware DB sync, and repeated
          // webview focus events otherwise duplicate the events request.
          // request-storm-allow: one user-driven focus refresh for provider data.
          refetchOnWindowFocus: !isAgentNativeDesktop(),
          retry: 1,
        },
      },
    }),
  );
  const location = useLocation();
  const loaderData = useLoaderData<typeof loader>();
  const isPublicPath = isPublicBookingPath(location.pathname);

  return (
    <AppToolkitProvider>
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="calendar"
        isPublicPath={isPublicPath}
        sessionBypass={computeSessionBypass()}
        toaster={<Toaster richColors position="bottom-center" />}
        i18n={{
          catalog: i18nCatalog,
          initialLocale: loaderData.locale,
          initialPreference: loaderData.preference,
          initialMessages: loaderData.messages,
          persistPreference: !isPublicPath,
        }}
      >
        {isPublicPath ? (
          <Outlet />
        ) : (
          <Suspense fallback={<AppShellSkeleton layout="calendar" />}>
            <LazyPrivateAppContent />
          </Suspense>
        )}
      </AppProviders>
    </AppToolkitProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";

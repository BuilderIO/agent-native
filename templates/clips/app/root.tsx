import { configureTracking } from "@agent-native/core/client/analytics";
import { agentNativePath, appPath } from "@agent-native/core/client/api-path";
import { getBrowserTabId } from "@agent-native/core/client/browser-tab-id";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import {
  getLocaleInitScript,
  type LocaleCode,
  type LocaleMessages,
  type LocalizationPreference,
  useT,
} from "@agent-native/core/client/i18n";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { useSession } from "@agent-native/core/client/use-session";
import { resolveLocaleFromRequest } from "@agent-native/core/server";
import { DevOverlay } from "@agent-native/toolkit/app/dev-overlay";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { IconCheck } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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
import { toast } from "sonner";

import { BugReportDialog } from "@/components/bug-report/bug-report-dialog";
import { ClipsCommandMenu } from "@/components/clips-command-menu";
import { LibraryLayout } from "@/components/library/library-layout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { useNavigationState } from "@/hooks/use-navigation-state";
import {
  buildClipsExtensionBaseUrl,
  fetchClipsExtensionSession,
  type ClipsExtensionSession,
} from "@/lib/extension-auth";
import {
  isLegacyRecordingPath,
  isRecordingSharePath,
  isStandalonePublicPath,
} from "@/lib/public-ssr-paths";
import { getClipsRecordingBootstrapScriptBody } from "@/lib/recording-player-bootstrap";

import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { i18nCatalog } from "./i18n";

import stylesheet from "./global.css?url";

configureTracking({
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-clips",
    app_name: "clips",
    template_name: "clips",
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
    (await i18nCatalog.loadMessages?.(resolved.locale)) ?? i18nCatalog.messages;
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

const THEME_INIT_SCRIPT_SELECTOR = "script[data-agent-native-theme-init]";
const LOCALE_INIT_SCRIPT_SELECTOR = "script[data-agent-native-locale-init]";
const RECORDING_BOOTSTRAP_SCRIPT_SELECTOR =
  "script[data-clips-recording-bootstrap]";

function getHydrationStableThemeInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      THEME_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getThemeInitScript();
}

function getHydrationStableLocaleInitScript(
  options: Parameters<typeof getLocaleInitScript>[0],
) {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      LOCALE_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getLocaleInitScript(options);
}

function getHydrationStableRecordingBootstrapScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      RECORDING_BOOTSTRAP_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getClipsRecordingBootstrapScriptBody();
}

const THEME_INIT_SCRIPT = getHydrationStableThemeInitScript();
const RECORDING_BOOTSTRAP_SCRIPT = getHydrationStableRecordingBootstrapScript();

const DEFAULT_LOADER_DATA: RootLoaderData = {
  locale: "en-US",
  preference: { locale: "system" },
  dir: "ltr",
  messages: i18nCatalog.messages,
};

export function Layout({ children }: { children: React.ReactNode }) {
  const loaderData =
    useRouteLoaderData<typeof loader>("root") ?? DEFAULT_LOADER_DATA;
  const localeInitScript = getHydrationStableLocaleInitScript({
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
          data-clips-recording-bootstrap="1"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: RECORDING_BOOTSTRAP_SCRIPT }}
        />
        <script
          data-agent-native-theme-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: localeInitScript }}
        />
        <meta name="theme-color" content="#18181B" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Clips" />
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

function DbSyncSetup() {
  const qc = useQueryClient();
  useNavigationState();
  useDbSync({
    queryClient: qc,
    queryKeys: [
      "recordings",
      "transcripts",
      "comments",
      "viewers",
      "folders",
      "spaces",
      "workspace",
      "insights",
    ],
    ignoreSource: getBrowserTabId(),
  });
  return null;
}

type ExternalChromeRuntime = {
  lastError?: { message?: string };
  sendMessage: (
    extensionId: string,
    message: Record<string, unknown>,
    callback?: (response?: { ok?: boolean; error?: string }) => void,
  ) => void;
};

const EXTENSION_HANDOFF_TIMEOUT_MS = 10_000;

function ClipsExtensionAuthBridge() {
  const location = useLocation();
  const t = useT();
  const [showAuthSuccess, setShowAuthSuccess] = useState(false);
  const unmountedRef = useRef(false);
  const startedForRef = useRef<string | null>(null);

  const params = new URLSearchParams(location.search);
  const requestedExtensionId =
    params.get("clipsExtensionAuth") === "1"
      ? params.get("clipsExtensionId")?.trim() || null
      : null;

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  // Keyed on the requested extension id, not the whole URL: a client redirect
  // right after landing (onboarding, org selection) drops the query string and
  // must not abandon a handoff that is already in flight.
  useEffect(() => {
    if (!requestedExtensionId) return;
    if (startedForRef.current === requestedExtensionId) return;
    startedForRef.current = requestedExtensionId;
    const targetExtensionId = requestedExtensionId;

    let removeBridgeListener: (() => void) | null = null;
    let settled = false;
    const isActive = () => !unmountedRef.current && !settled;

    // One deadline for the whole handoff: the session fetch, the direct
    // extension message, and the page-bridge fallback can each fail to settle.
    const deadline = window.setTimeout(
      () =>
        failExtensionSignIn(new Error("The Clips extension did not respond.")),
      EXTENSION_HANDOFF_TIMEOUT_MS,
    );

    const settle = (): boolean => {
      if (settled) return false;
      settled = true;
      window.clearTimeout(deadline);
      removeBridgeListener?.();
      removeBridgeListener = null;
      return true;
    };

    function failExtensionSignIn(error?: unknown) {
      if (!settle()) return;
      startedForRef.current = null;
      if (unmountedRef.current) return;
      if (error)
        console.error("Could not complete Clips extension sign-in.", error);
      toast.error(t("recordingPage.tryAgainMoment"));
    }

    const completeExtensionSignIn = () => {
      if (!settle() || unmountedRef.current) return;
      const cleaned = new URL(window.location.href);
      cleaned.searchParams.delete("clipsExtensionAuth");
      cleaned.searchParams.delete("clipsExtensionId");
      window.history.replaceState(window.history.state, "", cleaned);
      setShowAuthSuccess(true);
    };

    async function sendSessionToExtension() {
      const runtime = (
        window as Window & {
          chrome?: { runtime?: ExternalChromeRuntime };
        }
      ).chrome?.runtime;

      let session: ClipsExtensionSession | null;
      try {
        session = await fetchClipsExtensionSession(
          () =>
            fetch(agentNativePath("/_agent-native/auth/session"), {
              credentials: "include",
              cache: "no-store",
            }),
          isActive,
        );
      } catch (error) {
        failExtensionSignIn(error);
        return;
      }
      if (!isActive()) return;
      if (!session) {
        failExtensionSignIn(new Error("No signed-in Clips session was found."));
        return;
      }

      const message = {
        source: "clips-auth-bridge",
        kind: "session",
        token: session.token,
        email: session.email,
        clipsBaseUrl: buildClipsExtensionBaseUrl(
          window.location.origin,
          appPath("/"),
        ),
      } as const;
      const sendViaPageBridge = () => {
        const onMessage = (event: MessageEvent) => {
          if (
            event.source !== window ||
            event.origin !== window.location.origin
          ) {
            return;
          }
          const data = event.data as
            | { source?: unknown; kind?: unknown; ok?: unknown }
            | undefined;
          if (
            data?.source !== "clips-auth-bridge" ||
            data.kind !== "session-result"
          ) {
            return;
          }
          if (data.ok === true) completeExtensionSignIn();
          else
            failExtensionSignIn(
              new Error("The extension rejected the session."),
            );
        };
        removeBridgeListener = () =>
          window.removeEventListener("message", onMessage);
        window.addEventListener("message", onMessage);
        window.postMessage(message, window.location.origin);
      };

      if (!runtime?.sendMessage) {
        sendViaPageBridge();
        return;
      }

      runtime.sendMessage(
        targetExtensionId,
        {
          type: "CLIPS_AUTH_SESSION",
          token: message.token,
          email: message.email,
          clipsBaseUrl: message.clipsBaseUrl,
        },
        (extensionResponse) => {
          if (!isActive()) return;
          if (!runtime.lastError && extensionResponse?.ok) {
            completeExtensionSignIn();
            return;
          }
          sendViaPageBridge();
        },
      );
    }

    void sendSessionToExtension();
  }, [requestedExtensionId, t]);

  return (
    <Dialog open={showAuthSuccess} onOpenChange={setShowAuthSuccess}>
      <DialogContent className="max-w-sm text-center sm:text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <IconCheck className="h-9 w-9" strokeWidth={2.5} />
        </div>
        <DialogHeader className="items-center text-center sm:text-center">
          <DialogTitle>{t("root.extensionSignedInTitle")}</DialogTitle>
          <DialogDescription className="max-w-xs">
            {t("root.extensionSignedInDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button type="button" onClick={() => setShowAuthSuccess(false)}>
            {t("root.gotIt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PrivateAppContent() {
  const location = useLocation();
  const { status: sessionStatus } = useSession();
  const authenticatedShare =
    typeof window !== "undefined" &&
    isRecordingSharePath(location.pathname) &&
    sessionStatus === "authenticated";
  const standalonePublic =
    isStandalonePublicPath(location.pathname) && !authenticatedShare;
  const [cmdkOpen, setCmdkOpen] = useState(false);

  return (
    <>
      {standalonePublic ? null : <DbSyncSetup />}
      {standalonePublic ? null : <ClipsExtensionAuthBridge />}
      {standalonePublic ? null : (
        <ClipsCommandMenu open={cmdkOpen} onOpenChange={setCmdkOpen} />
      )}
      {standalonePublic ? null : <BugReportDialog />}
      {standalonePublic ? null : <DevOverlay />}
      {authenticatedShare ? (
        <LibraryLayout>
          <Outlet />
        </LibraryLayout>
      ) : (
        <Outlet />
      )}
    </>
  );
}

export default function Root() {
  const location = useLocation();
  const loaderData = useLoaderData<typeof loader>();
  const [queryClient] = useState(() => createAgentNativeQueryClient());
  const isPublicPath = isStandalonePublicPath(location.pathname);
  const legacyRecordingPath = isLegacyRecordingPath(location.pathname);
  const publicSharePath = location.pathname.startsWith("/share/");
  return (
    <AppToolkitProvider>
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="prompt-library"
        isPublicPath={isPublicPath}
        sessionBypass={legacyRecordingPath}
        showEnvironmentBadge={isPublicPath && !publicSharePath}
        toaster={
          <Toaster
            richColors
            closeButton
            expand
            position="top-center"
            offset={{ top: 16 }}
            mobileOffset={{ top: 12 }}
          />
        }
        i18n={{
          catalog: i18nCatalog,
          initialLocale: loaderData.locale,
          initialPreference: loaderData.preference,
          initialMessages: loaderData.messages,
          persistPreference: !isPublicPath,
        }}
      >
        <PrivateAppContent />
      </AppProviders>
    </AppToolkitProvider>
  );
}

export { ErrorBoundary } from "@agent-native/toolkit/app/shared";

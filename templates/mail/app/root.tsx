import { configureTracking } from "@agent-native/core/client/analytics";
import { appPath, appApiPath } from "@agent-native/core/client/api-path";
import { createAgentNativeQueryClient } from "@agent-native/core/client/create-query-client";
import { getEmbedAuthToken } from "@agent-native/core/client/host";
import {
  DEFAULT_LOCALE,
  LOCALE_HYDRATION_GLOBAL,
  LOCALE_STORAGE_KEY,
  getLocaleInitScript,
  normalizeLocaleCode,
  type LocaleCode,
} from "@agent-native/core/client/i18n";
import {
  isDynamicImportFailureMessage,
  recoverFromStaleChunkError,
} from "@agent-native/core/client/route-chunk-recovery";
import { getThemeInitScript } from "@agent-native/core/client/theme";
import { useDbSync } from "@agent-native/core/client/use-db-sync";
import { useSession } from "@agent-native/core/client/use-session";
import { ErrorReportActions } from "@agent-native/toolkit/app/feedback";
import { AppProviders } from "@agent-native/toolkit/app/providers";
import { AppShellSkeleton } from "@agent-native/toolkit/app/shared";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteError,
} from "react-router";
import type { LinksFunction } from "react-router";

import { AppLayout } from "@/components/layout/AppLayout";
import "@/components/onboarding/register-first-run";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { AppToolkitProvider } from "@/components/ui/toolkit-provider";
import { LABELS_QUERY_KEY, markExternalEmailRefresh } from "@/hooks/use-emails";
import {
  INBOX_THREADS_QUERY_KEY,
  invalidateInboxThreads,
} from "@/hooks/use-inbox-threads";
import {
  MAIL_INTEGRATION_STATUS_QUERY_KEY,
  mailIntegrationProviderFromAppStateKey,
} from "@/lib/integration-status";
import { shouldInvalidateMailQueryForActionEvent } from "@/lib/sync-invalidation";
import { TAB_ID } from "@/lib/tab-id";
import {
  bindThreadCacheQueryClient,
  getThreadCacheOwner,
  setThreadCacheOwner,
} from "@/lib/thread-cache";

import {
  BUILDER_SIGNUP_EXPERIMENT_ID,
  BUILDER_SIGNUP_HOSTED_HOSTS,
} from "../shared/builder-signup.js";
import { i18nCatalog } from "./i18n";

import stylesheet from "./global.css?url";
configureTracking({
  sessionReplay: {
    console: false,
    network: false,
    sensitiveQueryParams: ["q"],
  },
  getDefaultProps: (_name, properties) => ({
    ...properties,
    app: "agent-native-mail",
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

const MAIL_ERROR_COPY: Record<
  LocaleCode,
  {
    title: string;
    fallback: string;
    back: string;
    reload: string;
    loading: string;
    sendFeedback: string;
    feedbackPlaceholder: string;
    openGitHubIssue: string;
  }
> = {
  "en-US": {
    title: "Mail could not load this view.",
    fallback: "Something went wrong while loading Mail.",
    back: "Back",
    reload: "Reload",
    loading: "Reloading Mail...",
    sendFeedback: "Send feedback",
    feedbackPlaceholder:
      "Describe what happened before this Mail error appeared.",
    openGitHubIssue: "Open GitHub issue",
  },
  "zh-CN": {
    title: "Mail 无法加载此视图。",
    fallback: "加载 Mail 时出现问题。",
    back: "返回",
    reload: "重新加载",
    loading: "正在重新加载 Mail...",
    sendFeedback: "发送反馈",
    feedbackPlaceholder: "描述此 Mail 错误出现前发生了什么。",
    openGitHubIssue: "打开 GitHub issue",
  },
  "zh-TW": {
    title: "Mail 無法載入此檢視。",
    fallback: "載入 Mail 時發生問題。",
    back: "返回",
    reload: "重新載入",
    loading: "正在重新載入 Mail...",
    sendFeedback: "傳送意見回饋",
    feedbackPlaceholder: "描述此 Mail 錯誤出現前發生了什麼。",
    openGitHubIssue: "開啟 GitHub issue",
  },
  "es-ES": {
    title: "Mail no pudo cargar esta vista.",
    fallback: "Algo salió mal al cargar Mail.",
    back: "Atrás",
    reload: "Recargar",
    loading: "Recargando Mail...",
    sendFeedback: "Enviar comentarios",
    feedbackPlaceholder:
      "Describe qué pasó antes de que apareciera este error de Mail.",
    openGitHubIssue: "Abrir issue en GitHub",
  },
  "fr-FR": {
    title: "Mail n'a pas pu charger cette vue.",
    fallback: "Un problème est survenu lors du chargement de Mail.",
    back: "Retour",
    reload: "Recharger",
    loading: "Rechargement de Mail...",
    sendFeedback: "Envoyer un retour",
    feedbackPlaceholder:
      "Décrivez ce qui s'est passé avant cette erreur de Mail.",
    openGitHubIssue: "Ouvrir une issue GitHub",
  },
  "de-DE": {
    title: "Mail konnte diese Ansicht nicht laden.",
    fallback: "Beim Laden von Mail ist ein Fehler aufgetreten.",
    back: "Zurück",
    reload: "Neu laden",
    loading: "Mail wird neu geladen...",
    sendFeedback: "Feedback senden",
    feedbackPlaceholder:
      "Beschreiben Sie, was vor diesem Mail-Fehler passiert ist.",
    openGitHubIssue: "GitHub-Issue öffnen",
  },
  "ja-JP": {
    title: "Mail はこのビューを読み込めませんでした。",
    fallback: "Mail の読み込み中に問題が発生しました。",
    back: "戻る",
    reload: "再読み込み",
    loading: "Mail を再読み込み中...",
    sendFeedback: "フィードバックを送信",
    feedbackPlaceholder:
      "この Mail エラーの直前に起きたことを説明してください。",
    openGitHubIssue: "GitHub issue を開く",
  },
  "ko-KR": {
    title: "Mail에서 이 보기를 불러올 수 없습니다.",
    fallback: "Mail을 불러오는 중 문제가 발생했습니다.",
    back: "뒤로",
    reload: "새로고침",
    loading: "Mail 새로고침 중...",
    sendFeedback: "피드백 보내기",
    feedbackPlaceholder:
      "이 Mail 오류가 나타나기 전에 무슨 일이 있었는지 적어 주세요.",
    openGitHubIssue: "GitHub issue 열기",
  },
  "pt-BR": {
    title: "O Mail não conseguiu carregar esta visualização.",
    fallback: "Algo deu errado ao carregar o Mail.",
    back: "Voltar",
    reload: "Recarregar",
    loading: "Recarregando o Mail...",
    sendFeedback: "Enviar feedback",
    feedbackPlaceholder:
      "Descreva o que aconteceu antes deste erro do Mail aparecer.",
    openGitHubIssue: "Abrir issue no GitHub",
  },
  "hi-IN": {
    title: "Mail यह दृश्य लोड नहीं कर सका।",
    fallback: "Mail लोड करते समय कुछ गलत हुआ।",
    back: "वापस",
    reload: "रीलोड करें",
    loading: "Mail रीलोड हो रहा है...",
    sendFeedback: "फ़ीडबैक भेजें",
    feedbackPlaceholder: "इस Mail त्रुटि से पहले क्या हुआ, उसका वर्णन करें।",
    openGitHubIssue: "GitHub issue खोलें",
  },
  "ar-SA": {
    title: "تعذر على Mail تحميل هذا العرض.",
    fallback: "حدث خطأ أثناء تحميل Mail.",
    back: "رجوع",
    reload: "إعادة التحميل",
    loading: "جارٍ إعادة تحميل Mail...",
    sendFeedback: "إرسال الملاحظات",
    feedbackPlaceholder: "صف ما حدث قبل ظهور خطأ Mail هذا.",
    openGitHubIssue: "فتح مشكلة في GitHub",
  },
};

function activeErrorLocale(): LocaleCode {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const hydrated = (window as any)[LOCALE_HYDRATION_GLOBAL]?.locale;
  const stored = window.localStorage?.getItem(LOCALE_STORAGE_KEY);
  return (
    normalizeLocaleCode(stored) ??
    normalizeLocaleCode(hydrated) ??
    DEFAULT_LOCALE
  );
}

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
        <meta name="theme-color" content="#3B82F6" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="Mail" />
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

function AutoFocus() {
  useEffect(() => {
    window.focus();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") window.focus();
    };
    const handleFocusRestore = () => window.focus();
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("click", handleFocusRestore, true);
    document.documentElement.addEventListener("mouseenter", handleFocusRestore);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("click", handleFocusRestore, true);
      document.documentElement.removeEventListener(
        "mouseenter",
        handleFocusRestore,
      );
    };
  }, []);
  return null;
}

function AutomationTrigger() {
  const lastTrigger = useRef(0);
  useEffect(() => {
    const trigger = () => {
      const now = Date.now();
      if (now - lastTrigger.current < 30_000) return;
      lastTrigger.current = now;
      fetch(appApiPath("/api/automations/trigger"), { method: "POST" }).catch(
        () => {},
      );
    };
    trigger();
    const onVisibility = () => {
      if (document.visibilityState === "visible") trigger();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  return null;
}

function VisibilityRefresh() {
  const qc = useQueryClient();
  const lastRefresh = useRef(0);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefresh.current < 60_000) return;
      lastRefresh.current = now;
      void qc.invalidateQueries({ queryKey: ["emails"] });
      void qc.invalidateQueries({ queryKey: LABELS_QUERY_KEY });
      void invalidateInboxThreads(qc);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [qc]);
  return null;
}

type MailSyncEvent = {
  source?: string;
  type: string;
  path?: string;
  key?: string;
  requestSource?: string;
};

const MAIL_QUERY_MUTATION_ACTIONS = new Set([
  "apply-ai-filter",
  "archive-email",
  "bulk-archive",
  "cancel-scheduled-email",
  "confirm-uncertain-scheduled-email",
  "create-scheduled-send",
  "manage-draft",
  "mark-read",
  "mark-thread-read",
  "move-email",
  "resync-inbox",
  "retry-uncertain-scheduled-email",
  "send-email",
  "send-queued-drafts",
  "send-scheduled-email-now",
  "star-email",
  "trash-email",
  "unarchive-email",
  "untrash-email",
  "update-queued-draft",
]);

const INTEGRATION_KEY_ACTIONS = new Set([
  "save-integration-key",
  "delete-integration-key",
]);

const SCHEDULED_JOB_MUTATION_ACTIONS = new Set([
  "cancel-scheduled-email",
  "confirm-uncertain-scheduled-email",
  "create-scheduled-send",
  "retry-uncertain-scheduled-email",
  "send-scheduled-email-now",
]);

export function createMailSyncEventHandler(qc: QueryClient) {
  let refreshSignalInvalidationScheduled = false;
  let actionQueryInvalidationScheduled = false;
  let settingsInvalidationScheduled = false;
  const pendingSettingsInvalidations = new Set<
    "settings" | "mail-inbox" | "agent-engines"
  >();

  return (data: MailSyncEvent) => {
    const isOwnEvent = data.requestSource === TAB_ID;
    const invalidateSettingsSurfaces = () => {
      void qc.invalidateQueries({ queryKey: ["scheduled-jobs"] });
      void qc.invalidateQueries({ queryKey: ["automations"] });
      void qc.invalidateQueries({ queryKey: ["gmail-filters"] });
      void qc.invalidateQueries({ queryKey: ["google-status"] });
      void qc.invalidateQueries({ queryKey: ["automation-settings"] });
      void qc.invalidateQueries({ queryKey: ["framework-triggers-mail"] });
      void qc.invalidateQueries({ queryKey: ["agent-engines"] });
    };

    if (data.source === "app-state") {
      const integrationProvider = mailIntegrationProviderFromAppStateKey(
        data.key,
      );
      if (integrationProvider && !isOwnEvent) {
        void qc.invalidateQueries({
          queryKey: MAIL_INTEGRATION_STATUS_QUERY_KEY,
        });
        void qc.invalidateQueries({
          queryKey:
            integrationProvider === "*"
              ? ["integration-data"]
              : ["integration-data", integrationProvider],
        });
      }
      if (
        (data.key?.startsWith("compose-") || data.key === "*") &&
        !isOwnEvent
      ) {
        void qc.invalidateQueries({
          queryKey: ["compose-drafts"],
          refetchType: "all",
        });
      }
      if (data.key === "refresh-signal" && !isOwnEvent) {
        markExternalEmailRefresh();
        void qc.invalidateQueries({ queryKey: ["emails"] });
        void qc.invalidateQueries({ queryKey: ["email"] });
        if (!refreshSignalInvalidationScheduled) {
          refreshSignalInvalidationScheduled = true;
          queueMicrotask(() => {
            refreshSignalInvalidationScheduled = false;
            void qc.invalidateQueries({ queryKey: LABELS_QUERY_KEY });
            // Another session's change only needs the SQL read refreshed. It
            // does not force a Gmail sync; that stays with explicit refresh.
            void qc.invalidateQueries({ queryKey: INBOX_THREADS_QUERY_KEY });
          });
        }
      }
    } else if (data.source === "settings") {
      if (!isOwnEvent) {
        const key = data.key ?? "";
        if (!key || key === "*") pendingSettingsInvalidations.add("settings");
        if (key === "agent-engine" || key.endsWith(":agent-engine")) {
          pendingSettingsInvalidations.add("agent-engines");
        }
        if (key === "mail-settings" || key.endsWith(":mail-settings")) {
          pendingSettingsInvalidations.add("settings");
          pendingSettingsInvalidations.add("mail-inbox");
        }
        if (
          pendingSettingsInvalidations.size > 0 &&
          !settingsInvalidationScheduled
        ) {
          settingsInvalidationScheduled = true;
          queueMicrotask(() => {
            settingsInvalidationScheduled = false;
            const invalidations = [...pendingSettingsInvalidations];
            pendingSettingsInvalidations.clear();
            if (invalidations.includes("settings")) {
              void qc.invalidateQueries({ queryKey: ["settings"] });
            }
            if (invalidations.includes("mail-inbox")) {
              void qc.invalidateQueries({
                queryKey: ["action", "list-inbox-threads"],
              });
              void qc.invalidateQueries({ queryKey: ["mail-inbox-overview"] });
            }
            if (invalidations.includes("agent-engines")) {
              void qc.invalidateQueries({ queryKey: ["agent-engines"] });
            }
          });
        }
      }
    } else if (data.source === "action") {
      if (data.key && INTEGRATION_KEY_ACTIONS.has(data.key)) {
        void qc.invalidateQueries({
          queryKey: MAIL_INTEGRATION_STATUS_QUERY_KEY,
        });
        void qc.invalidateQueries({ queryKey: ["integration-data"] });
        return;
      }
      if (!data.key || !MAIL_QUERY_MUTATION_ACTIONS.has(data.key)) return;
      if (SCHEDULED_JOB_MUTATION_ACTIONS.has(data.key)) {
        void qc.invalidateQueries({ queryKey: ["scheduled-jobs"] });
      }
      if (!actionQueryInvalidationScheduled) {
        actionQueryInvalidationScheduled = true;
        queueMicrotask(() => {
          actionQueryInvalidationScheduled = false;
          void qc.invalidateQueries({ queryKey: ["emails"] });
          void qc.invalidateQueries({ queryKey: ["email"] });
          void qc.invalidateQueries({ queryKey: LABELS_QUERY_KEY });
        });
      }
    } else if (data.source === "screen-refresh") {
      if (!isOwnEvent) {
        markExternalEmailRefresh();
        void qc.invalidateQueries({ queryKey: ["emails"] });
        void qc.invalidateQueries({ queryKey: ["email"] });
        invalidateSettingsSurfaces();
      }
    }
  };
}

function DbSyncSetup() {
  const qc = useQueryClient();
  const location = useLocation();
  const onEvent = useMemo(() => createMailSyncEventHandler(qc), [qc]);

  useDbSync({
    queryClient: qc,
    queryKeys: [],
    actionInvalidatePredicate: shouldInvalidateMailQueryForActionEvent,
    ignoreSource: TAB_ID,
    onEvent,
    realtime: isPrivateInboxPath(location.pathname)
      ? { reason: "new mail arrives while the inbox is open" }
      : undefined,
    pauseWhenHidden: true,
  });
  return null;
}

const PRIVATE_MAIL_VIEWS = new Set([
  "inbox",
  "unread",
  "starred",
  "snoozed",
  "scheduled",
  "sent",
  "drafts",
  "archive",
  "trash",
  "all",
]);

export function isPrivateInboxPath(pathname: string): boolean {
  const view = pathname.split("/").filter(Boolean)[0];
  return view !== undefined && PRIVATE_MAIL_VIEWS.has(view);
}

const MAIL_TOASTER = <Toaster richColors position="bottom-left" />;

function AppContent() {
  const { session, status } = useSession();
  const owner = status === "authenticated" ? (session?.userId ?? null) : null;
  const [cacheOwner, setCacheOwner] = useState(getThreadCacheOwner);
  useLayoutEffect(() => {
    setThreadCacheOwner(owner);
    setCacheOwner(owner);
  }, [owner]);

  if (status === "loading" || owner !== cacheOwner) return null;

  return (
    <>
      <AutoFocus />
      <AutomationTrigger />
      <VisibilityRefresh />
      <DbSyncSetup />
      <AppLayout>
        <Outlet />
      </AppLayout>
    </>
  );
}

/**
 * Bypass requires an actual embed credential, not just the `embedded=1`
 * display flag isMcpEmbedSurface() checks (that flag stays app-chrome-only —
 * see its other call sites): the Electron desktop shell opens every app tab
 * with that flag and no token, and a bare-flag bypass sent those signed-out
 * tabs straight into an infinite 401 poll instead of sign-in.
 */
export function computeSessionBypass(): boolean {
  return Boolean(getEmbedAuthToken());
}

export default function Root() {
  const [queryClient] = useState(() => {
    const client = createAgentNativeQueryClient();
    bindThreadCacheQueryClient(client);
    return client;
  });
  return (
    <AppToolkitProvider>
      <AppProviders
        builderSignupExperiment={BUILDER_SIGNUP_EXPERIMENT_ID}
        builderSignupHostedHosts={BUILDER_SIGNUP_HOSTED_HOSTS}
        queryClient={queryClient}
        skeletonLayout="mail"
        themeAttribute={["class", "data-theme"]}
        tooltipDelayDuration={300}
        toaster={MAIL_TOASTER}
        sessionBypass={computeSessionBypass()}
        i18n={{ catalog: i18nCatalog }}
      >
        <AppContent />
      </AppProviders>
    </AppToolkitProvider>
  );
}

function routeErrorMessage(error: unknown, fallback: string): string {
  if (isRouteErrorResponse(error)) {
    if (typeof error.data === "string" && error.data.trim()) {
      return error.data;
    }
    if (
      error.data &&
      typeof error.data === "object" &&
      "message" in error.data &&
      typeof error.data.message === "string"
    ) {
      return error.data.message;
    }
    return error.statusText || `Request failed (${error.status})`;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return fallback;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const copy =
    MAIL_ERROR_COPY[activeErrorLocale()] ?? MAIL_ERROR_COPY[DEFAULT_LOCALE];
  const message = routeErrorMessage(error, copy.fallback);
  const staleChunk = isDynamicImportFailureMessage(message);
  const [recovering, setRecovering] = useState(staleChunk);

  useEffect(() => {
    if (!staleChunk) {
      setRecovering(false);
      return;
    }
    if (!recoverFromStaleChunkError(error)) setRecovering(false);
  }, [error, staleChunk]);

  if (recovering) return <AppShellSkeleton layout="mail" />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div className="w-full max-w-md text-center">
        <p className="text-sm font-semibold">{copy.title}</p>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.history.back()}
          >
            {copy.back}
          </Button>
          <Button size="sm" onClick={() => window.location.reload()}>
            {copy.reload}
          </Button>
        </div>
        <ErrorReportActions
          appName="Mail"
          title={copy.title}
          details={message}
          issueTitle={`Mail error: ${copy.title}`}
          feedbackLabel={copy.sendFeedback}
          feedbackPlaceholder={copy.feedbackPlaceholder}
          githubLabel={copy.openGitHubIssue}
          className="mt-4"
        />
      </div>
    </div>
  );
}

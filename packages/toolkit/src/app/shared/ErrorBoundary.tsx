import { captureException } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { injectedAgentNativeAppId } from "@agent-native/core/client/app-config";
import {
  isDynamicImportFailureMessage,
  recoverFromStaleChunkError,
} from "@agent-native/core/client/route-chunk-recovery";
import { themeStorageKeyForApp } from "@agent-native/core/client/theme";
import {
  DEFAULT_LOCALE,
  LOCALE_HYDRATION_GLOBAL,
  LOCALE_STORAGE_KEY,
  normalizeLocaleCode,
  type LocaleCode,
} from "@agent-native/core/localization/shared";
import { useEffect, useRef, useState } from "react";
import {
  isRouteErrorResponse,
  useInRouterContext,
  useRouteError,
} from "react-router";

import { getAgentKitControlsRoute } from "../../design-system/agentkit-controls-route.js";
import { ErrorReportActions } from "../feedback/ErrorReportActions.js";
import { ErrorStateBaseUi } from "./ErrorStateBaseUi.js";

const primaryActionClassName =
  "inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 cursor-pointer";

type ErrorCopy = {
  loadingLatest: string;
  genericTitle: string;
  genericDetails: string;
  notFoundTitle: string;
  notFoundDetails: string;
  statusTitle: (status: number) => string;
  goHome: string;
  sendFeedback: string;
  feedbackPlaceholder: string;
  openGitHubIssue: string;
  details: string;
  copyDetails: string;
  copied: string;
  recoveryHint: string;
  errorId: string;
};

const errorCopy: Record<LocaleCode, ErrorCopy> & { "en-US": ErrorCopy } = {
  "en-US": {
    loadingLatest: "Loading the latest version...",
    genericTitle: "Something went wrong",
    genericDetails: "An unexpected error occurred.",
    notFoundTitle: "Page not found",
    notFoundDetails: "We couldn't find this page.",
    statusTitle: (status) => `${status} Error`,
    goHome: "Go home",
    sendFeedback: "Send feedback",
    feedbackPlaceholder: "Describe what happened before this error appeared.",
    openGitHubIssue: "Open GitHub issue",
    details: "Details",
    copyDetails: "Copy details",
    copied: "Copied",
    recoveryHint:
      "Reload the page or go home. If it keeps happening, send feedback.",
    errorId: "Error ID",
  },
  "zh-CN": {
    loadingLatest: "正在加载最新版本...",
    genericTitle: "出错了",
    genericDetails: "发生了意外错误。",
    notFoundTitle: "页面未找到",
    notFoundDetails: "我们找不到这个页面。",
    statusTitle: (status) => `${status} 错误`,
    goHome: "回到首页",
    sendFeedback: "发送反馈",
    feedbackPlaceholder: "描述此错误出现前发生了什么。",
    openGitHubIssue: "打开 GitHub issue",
    details: "详情",
    copyDetails: "复制详情",
    copied: "已复制",
    recoveryHint: "请刷新页面或回到首页。如果问题持续出现，请发送反馈。",
    errorId: "错误 ID",
  },
  "zh-TW": {
    loadingLatest: "正在載入最新版本...",
    genericTitle: "發生錯誤",
    genericDetails: "發生未預期的錯誤。",
    notFoundTitle: "找不到頁面",
    notFoundDetails: "找不到這個頁面。",
    statusTitle: (status) => `${status} 錯誤`,
    goHome: "回首頁",
    sendFeedback: "傳送意見回饋",
    feedbackPlaceholder: "描述此錯誤出現前發生了什麼。",
    openGitHubIssue: "開啟 GitHub issue",
    details: "詳細資料",
    copyDetails: "複製詳細資料",
    copied: "已複製",
    recoveryHint:
      "請重新整理頁面或回到首頁。如果問題持續發生，請傳送意見回饋。",
    errorId: "錯誤 ID",
  },
  "es-ES": {
    loadingLatest: "Cargando la versión más reciente...",
    genericTitle: "Algo salió mal",
    genericDetails: "Se produjo un error inesperado.",
    notFoundTitle: "Página no encontrada",
    notFoundDetails: "No pudimos encontrar esta página.",
    statusTitle: (status) => `Error ${status}`,
    goHome: "Ir al inicio",
    sendFeedback: "Enviar comentarios",
    feedbackPlaceholder:
      "Describe qué pasó antes de que apareciera este error.",
    openGitHubIssue: "Abrir issue en GitHub",
    details: "Detalles",
    copyDetails: "Copiar detalles",
    copied: "Copiado",
    recoveryHint:
      "Recarga la página o ve al inicio. Si sigue ocurriendo, envía comentarios.",
    errorId: "ID de error",
  },
  "fr-FR": {
    loadingLatest: "Chargement de la dernière version...",
    genericTitle: "Un problème est survenu",
    genericDetails: "Une erreur inattendue s'est produite.",
    notFoundTitle: "Page introuvable",
    notFoundDetails: "Nous n'avons pas trouvé cette page.",
    statusTitle: (status) => `Erreur ${status}`,
    goHome: "Accueil",
    sendFeedback: "Envoyer un retour",
    feedbackPlaceholder: "Décrivez ce qui s'est passé avant cette erreur.",
    openGitHubIssue: "Ouvrir une issue GitHub",
    details: "Détails",
    copyDetails: "Copier les détails",
    copied: "Copié",
    recoveryHint:
      "Rechargez la page ou revenez à l'accueil. Si cela persiste, envoyez un retour.",
    errorId: "ID d'erreur",
  },
  "de-DE": {
    loadingLatest: "Neueste Version wird geladen...",
    genericTitle: "Etwas ist schiefgelaufen",
    genericDetails: "Ein unerwarteter Fehler ist aufgetreten.",
    notFoundTitle: "Seite nicht gefunden",
    notFoundDetails: "Wir konnten diese Seite nicht finden.",
    statusTitle: (status) => `Fehler ${status}`,
    goHome: "Zur Startseite",
    sendFeedback: "Feedback senden",
    feedbackPlaceholder: "Beschreiben Sie, was vor diesem Fehler passiert ist.",
    openGitHubIssue: "GitHub-Issue öffnen",
    details: "Details",
    copyDetails: "Details kopieren",
    copied: "Kopiert",
    recoveryHint:
      "Lade die Seite neu oder gehe zur Startseite. Wenn es weiter auftritt, sende Feedback.",
    errorId: "Fehler-ID",
  },
  "ja-JP": {
    loadingLatest: "最新バージョンを読み込み中...",
    genericTitle: "問題が発生しました",
    genericDetails: "予期しないエラーが発生しました。",
    notFoundTitle: "ページが見つかりません",
    notFoundDetails: "このページは見つかりませんでした。",
    statusTitle: (status) => `${status} エラー`,
    goHome: "ホームへ",
    sendFeedback: "フィードバックを送信",
    feedbackPlaceholder: "このエラーの直前に起きたことを説明してください。",
    openGitHubIssue: "GitHub issue を開く",
    details: "詳細",
    copyDetails: "詳細をコピー",
    copied: "コピーしました",
    recoveryHint:
      "ページを再読み込みするか、ホームへ移動してください。繰り返し起きる場合はフィードバックを送信してください。",
    errorId: "エラー ID",
  },
  "ko-KR": {
    loadingLatest: "최신 버전을 불러오는 중...",
    genericTitle: "문제가 발생했습니다",
    genericDetails: "예기치 않은 오류가 발생했습니다.",
    notFoundTitle: "페이지를 찾을 수 없음",
    notFoundDetails: "이 페이지를 찾을 수 없습니다.",
    statusTitle: (status) => `${status} 오류`,
    goHome: "홈으로 이동",
    sendFeedback: "피드백 보내기",
    feedbackPlaceholder:
      "이 오류가 나타나기 전에 무슨 일이 있었는지 적어 주세요.",
    openGitHubIssue: "GitHub issue 열기",
    details: "세부 정보",
    copyDetails: "세부 정보 복사",
    copied: "복사됨",
    recoveryHint:
      "페이지를 새로고침하거나 홈으로 이동하세요. 계속되면 피드백을 보내 주세요.",
    errorId: "오류 ID",
  },
  "pt-BR": {
    loadingLatest: "Carregando a versão mais recente...",
    genericTitle: "Algo deu errado",
    genericDetails: "Ocorreu um erro inesperado.",
    notFoundTitle: "Página não encontrada",
    notFoundDetails: "Não encontramos esta página.",
    statusTitle: (status) => `Erro ${status}`,
    goHome: "Ir para início",
    sendFeedback: "Enviar feedback",
    feedbackPlaceholder: "Descreva o que aconteceu antes deste erro aparecer.",
    openGitHubIssue: "Abrir issue no GitHub",
    details: "Detalhes",
    copyDetails: "Copiar detalhes",
    copied: "Copiado",
    recoveryHint:
      "Recarregue a página ou vá para o início. Se continuar, envie feedback.",
    errorId: "ID do erro",
  },
  "hi-IN": {
    loadingLatest: "नवीनतम संस्करण लोड हो रहा है...",
    genericTitle: "कुछ गलत हो गया",
    genericDetails: "एक अनपेक्षित त्रुटि हुई।",
    notFoundTitle: "पेज नहीं मिला",
    notFoundDetails: "हमें यह पेज नहीं मिला।",
    statusTitle: (status) => `${status} त्रुटि`,
    goHome: "होम पर जाएं",
    sendFeedback: "फ़ीडबैक भेजें",
    feedbackPlaceholder: "इस त्रुटि से पहले क्या हुआ, उसका वर्णन करें।",
    openGitHubIssue: "GitHub issue खोलें",
    details: "विवरण",
    copyDetails: "विवरण कॉपी करें",
    copied: "कॉपी किया गया",
    recoveryHint: "पेज रीलोड करें या होम पर जाएं। यदि यह बार-बार हो, तो फ़ीडबैक भेजें।",
    errorId: "त्रुटि ID",
  },
  "ar-SA": {
    loadingLatest: "جار تحميل أحدث إصدار...",
    genericTitle: "حدث خطأ ما",
    genericDetails: "حدث خطأ غير متوقع.",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundDetails: "تعذر العثور على هذه الصفحة.",
    statusTitle: (status) => `خطأ ${status}`,
    goHome: "العودة للرئيسية",
    sendFeedback: "إرسال الملاحظات",
    feedbackPlaceholder: "صف ما حدث قبل ظهور هذا الخطأ.",
    openGitHubIssue: "فتح مشكلة في GitHub",
    details: "التفاصيل",
    copyDetails: "نسخ التفاصيل",
    copied: "تم النسخ",
    recoveryHint:
      "أعد تحميل الصفحة أو عد إلى الرئيسية. إذا استمرت المشكلة، أرسل ملاحظاتك.",
    errorId: "معرّف الخطأ",
  },
};

function readErrorLocale(): LocaleCode {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const hydrated = (window as any)[LOCALE_HYDRATION_GLOBAL]?.locale;
  const stored = window.localStorage?.getItem(LOCALE_STORAGE_KEY);
  return (
    normalizeLocaleCode(hydrated) ??
    normalizeLocaleCode(stored) ??
    DEFAULT_LOCALE
  );
}

function useErrorCopy() {
  const [locale, setLocale] = useState<LocaleCode>(readErrorLocale);
  useEffect(() => {
    setLocale(readErrorLocale());
  }, []);
  return errorCopy[locale] ?? errorCopy["en-US"];
}

function useApplyThemeClass() {
  useEffect(() => {
    const root = document.documentElement;
    let storageUnreadable = false;
    const theme = resolveErrorBoundaryThemeClass(
      root,
      () => {
        try {
          return localStorage.getItem(
            themeStorageKeyForApp(injectedAgentNativeAppId()),
          );
        } catch {
          storageUnreadable = true;
          return null;
        }
      },
      () =>
        window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
    );
    if (storageUnreadable) {
      root.setAttribute("data-theme-status", "unreadable");
    } else {
      root.removeAttribute("data-theme-status");
    }
    if (theme) root.classList.add(theme);
  }, []);
}

export function resolveErrorBoundaryThemeClass(
  root: Pick<HTMLElement, "classList" | "getAttribute">,
  readStoredTheme: () => string | null,
  readSystemTheme: () => boolean,
): "dark" | "light" | undefined {
  if (root.classList.contains("dark") || root.classList.contains("light")) {
    return undefined;
  }

  const dataTheme = root.getAttribute("data-theme");
  if (dataTheme === "dark" || dataTheme === "light") return dataTheme;

  const storedTheme = readStoredTheme();
  if (storedTheme === "dark" || storedTheme === "light") return storedTheme;
  return readSystemTheme() ? "dark" : undefined;
}

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "";
}

export function isExpectedRouteNotFound(error: unknown): boolean {
  return isRouteErrorResponse(error) && error.status === 404;
}

function useStaleChunkRecovery(error: unknown): boolean {
  const [recovering, setRecovering] = useState(() =>
    isDynamicImportFailureMessage(errorMessageOf(error)),
  );
  useEffect(() => {
    if (!isDynamicImportFailureMessage(errorMessageOf(error))) {
      setRecovering(false);
      return;
    }
    if (!recoverFromStaleChunkError(error)) setRecovering(false);
  }, [error]);
  return recovering;
}

function UpdatingScreen() {
  const copy = useErrorCopy();
  return (
    <main className="flex items-center justify-center min-h-screen p-4 bg-background text-foreground">
      <p className="text-muted-foreground text-sm">{copy.loadingLatest}</p>
    </main>
  );
}

function ErrorScreen({
  error,
  genericErrors,
}: {
  error: unknown;
  genericErrors?: boolean;
}) {
  const copy = useErrorCopy();
  const recovering = useStaleChunkRecovery(error);
  const reportedErrorRef = useRef<unknown>(null);
  useEffect(() => {
    if (
      !error ||
      recovering ||
      isExpectedRouteNotFound(error) ||
      reportedErrorRef.current === error
    )
      return;
    reportedErrorRef.current = error;
    captureException(error, {
      tags: { boundary: "react-router-error-screen" },
      extra: {
        path:
          typeof window === "undefined" ? undefined : window.location.pathname,
      },
    });
  }, [error, recovering]);
  if (recovering) return <UpdatingScreen />;

  let status: number | null = null;
  let title = copy.genericTitle;
  let details = copy.genericDetails;
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (isExpectedRouteNotFound(error)) {
      title = copy.notFoundTitle;
      details = copy.notFoundDetails;
    } else {
      title = copy.statusTitle(error.status);
      if (!genericErrors) details = error.statusText || details;
    }
  } else if (error instanceof Error) {
    if (!genericErrors && error.message) {
      details = error.message;
    }
    const isDev =
      (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV ===
      true;
    if (isDev) {
      stack = error.stack;
    }
  } else if (!genericErrors && typeof error === "string" && error) {
    details = error;
  }

  if (typeof console !== "undefined" && error) {
    console.error("[ErrorBoundary]", error);
  }

  const isNotFound = isExpectedRouteNotFound(error);

  if (getAgentKitControlsRoute() === "base-ui") {
    return (
      <ErrorStateBaseUi
        title={title}
        details={details}
        status={status}
        isNotFound={isNotFound}
        {...(stack ? { stack } : {})}
        labels={copy}
      />
    );
  }

  return (
    <main className="flex items-center justify-center min-h-screen p-4 bg-background text-foreground">
      <div className="flex flex-col items-center text-center max-w-md">
        {status && (
          <span className="text-7xl font-bold tracking-tight text-muted-foreground/40">
            {status}
          </span>
        )}
        <h1 className="mt-3 text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-muted-foreground text-sm">{details}</p>
        <div className="mt-6 flex flex-col items-center gap-2">
          <a href={appPath("/")} className={primaryActionClassName}>
            {copy.goHome}
          </a>
          {!isNotFound && (
            <ErrorReportActions
              appName="Agent-Native"
              title={title}
              details={details}
              status={status}
              issueTitle={`Error screen: ${title}`}
              feedbackLabel={copy.sendFeedback}
              feedbackPlaceholder={copy.feedbackPlaceholder}
              githubLabel={copy.openGitHubIssue}
              feedbackClassName="h-9"
              githubClassName="h-9"
            />
          )}
        </div>
        {stack && (
          <pre className="mt-6 w-full text-start text-xs overflow-auto p-4 bg-muted rounded">
            <code>{stack}</code>
          </pre>
        )}
      </div>
    </main>
  );
}

function RoutedErrorScreen({ genericErrors }: { genericErrors: boolean }) {
  return <ErrorScreen error={useRouteError()} genericErrors={genericErrors} />;
}

export function ErrorBoundary({
  genericErrors = false,
}: { genericErrors?: boolean } = {}) {
  useApplyThemeClass();
  if (!useInRouterContext()) return <ErrorScreen error={undefined} />;
  return <RoutedErrorScreen genericErrors={genericErrors} />;
}

import { modsPinnedOff } from "@agent-native/toolkit/app/house/experience-mods";
import { appPath } from "@agent-native/core/client/api-path";
import { getLocaleInitScript } from "@agent-native/core/client/i18n";
import { signOut } from "@agent-native/core/client/sign-out";
import { getThemeInitScript } from "@agent-native/core/client/ui";
import { lazy, Suspense, useEffect } from "react";
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  Link,
  useLocation,
  useMatches,
  useRouteError,
  useRouteLoaderData,
  type ShouldRevalidateFunction,
} from "react-router";

const ErrorReportActions = lazy(() =>
  import("@agent-native/toolkit/app/feedback").then((module) => ({
    default: module.ErrorReportActions,
  })),
);

import { isMalformedThreadUrl } from "../shared/malformed-thread-url.js";
import { getPaletteInitScript } from "./lib/palette-theme";
import { referenceSkinAvailable } from "./lib/skin-access";
import { getVisualThemeInitScript } from "./lib/visual-theme";

import "./global.css";
import "./components/mail/phone-touch-targets.css";

declare const __AGENT_NATIVE_BUILD_ID__: string | undefined;
declare const __MAIL_APP_SOURCE__: string;

const MAIL_THEME_STORAGE_KEY = "mail-2:theme";
const THEME_INIT_SCRIPT_SELECTOR = "script[data-agent-native-theme-init]";
const LOCALE_INIT_SCRIPT_SELECTOR = "script[data-agent-native-locale-init]";

function getHydrationStableThemeInitScript() {
  if (typeof document !== "undefined") {
    const existing = document.querySelector<HTMLScriptElement>(
      THEME_INIT_SCRIPT_SELECTOR,
    );
    if (existing?.innerHTML) return existing.innerHTML;
  }
  return getThemeInitScript("system", true, undefined, {
    storageKey: MAIL_THEME_STORAGE_KEY,
    legacyStorageKey: "theme",
  });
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
const VISUAL_THEME_INIT_SCRIPT = getVisualThemeInitScript();
const PALETTE_INIT_SCRIPT = getPaletteInitScript();

const ERROR_COPY = {
  "en-US": {
    genericTitle: "Something went wrong",
    genericDetails: "Something unexpected went wrong.",
    notFoundTitle: "Page not found",
    notFoundDetails:
      "This page doesn't exist. It may have been moved or deleted.",
    statusTitle: (status: number) => `${status} Error`,
    goHome: "Go home",
    switchAccount: "Switch account",
    sendFeedback: "Send feedback",
    feedbackPlaceholder: "Describe what happened before this error appeared.",
    openGitHubIssue: "Open GitHub issue",
  },
  "zh-CN": {
    genericTitle: "出了点问题",
    genericDetails: "发生了意外错误。",
    notFoundTitle: "页面未找到",
    notFoundDetails: "此页面不存在。它可能已被移动或删除。",
    statusTitle: (status: number) => `${status} 错误`,
    goHome: "返回首页",
    switchAccount: "切换账号",
    sendFeedback: "发送反馈",
    feedbackPlaceholder: "描述此错误出现前发生了什么。",
    openGitHubIssue: "打开 GitHub issue",
  },
  "zh-TW": {
    genericTitle: "發生錯誤",
    genericDetails: "發生未預期的錯誤。",
    notFoundTitle: "找不到頁面",
    notFoundDetails: "此頁面不存在，可能已被移動或刪除。",
    statusTitle: (status: number) => `${status} 錯誤`,
    goHome: "返回首頁",
    switchAccount: "切換帳戶",
    sendFeedback: "傳送意見回饋",
    feedbackPlaceholder: "描述此錯誤出現前發生了什麼。",
    openGitHubIssue: "開啟 GitHub issue",
  },
  "es-ES": {
    genericTitle: "Algo salió mal",
    genericDetails: "Se produjo un error inesperado.",
    notFoundTitle: "Página no encontrada",
    notFoundDetails:
      "Esta página no existe. Puede que se haya movido o eliminado.",
    statusTitle: (status: number) => `Error ${status}`,
    goHome: "Ir al inicio",
    switchAccount: "Cambiar cuenta",
    sendFeedback: "Enviar comentarios",
    feedbackPlaceholder:
      "Describe qué pasó antes de que apareciera este error.",
    openGitHubIssue: "Abrir issue en GitHub",
  },
  "fr-FR": {
    genericTitle: "Une erreur est survenue",
    genericDetails: "Une erreur inattendue s'est produite.",
    notFoundTitle: "Page introuvable",
    notFoundDetails:
      "Cette page n'existe pas. Elle a peut-être été déplacée ou supprimée.",
    statusTitle: (status: number) => `Erreur ${status}`,
    goHome: "Retour à l'accueil",
    switchAccount: "Changer de compte",
    sendFeedback: "Envoyer un retour",
    feedbackPlaceholder: "Décrivez ce qui s'est passé avant cette erreur.",
    openGitHubIssue: "Ouvrir une issue GitHub",
  },
  "de-DE": {
    genericTitle: "Etwas ist schiefgelaufen",
    genericDetails: "Ein unerwarteter Fehler ist aufgetreten.",
    notFoundTitle: "Seite nicht gefunden",
    notFoundDetails:
      "Diese Seite existiert nicht. Sie wurde möglicherweise verschoben oder gelöscht.",
    statusTitle: (status: number) => `${status} Fehler`,
    goHome: "Zur Startseite",
    switchAccount: "Konto wechseln",
    sendFeedback: "Feedback senden",
    feedbackPlaceholder: "Beschreiben Sie, was vor diesem Fehler passiert ist.",
    openGitHubIssue: "GitHub-Issue öffnen",
  },
  "ja-JP": {
    genericTitle: "問題が発生しました",
    genericDetails: "予期しないエラーが発生しました。",
    notFoundTitle: "ページが見つかりません",
    notFoundDetails:
      "このページは存在しません。移動または削除された可能性があります。",
    statusTitle: (status: number) => `${status} エラー`,
    goHome: "ホームへ",
    switchAccount: "アカウントを切り替え",
    sendFeedback: "フィードバックを送信",
    feedbackPlaceholder: "このエラーの直前に起きたことを説明してください。",
    openGitHubIssue: "GitHub issue を開く",
  },
  "ko-KR": {
    genericTitle: "문제가 발생했습니다",
    genericDetails: "예상치 못한 오류가 발생했습니다.",
    notFoundTitle: "페이지를 찾을 수 없음",
    notFoundDetails:
      "이 페이지는 존재하지 않습니다. 이동되었거나 삭제되었을 수 있습니다.",
    statusTitle: (status: number) => `${status} 오류`,
    goHome: "홈으로 이동",
    switchAccount: "계정 전환",
    sendFeedback: "피드백 보내기",
    feedbackPlaceholder:
      "이 오류가 나타나기 전에 무슨 일이 있었는지 적어 주세요.",
    openGitHubIssue: "GitHub issue 열기",
  },
  "pt-BR": {
    genericTitle: "Algo deu errado",
    genericDetails: "Ocorreu um erro inesperado.",
    notFoundTitle: "Página não encontrada",
    notFoundDetails:
      "Esta página não existe. Ela pode ter sido movida ou excluída.",
    statusTitle: (status: number) => `Erro ${status}`,
    goHome: "Ir para o início",
    switchAccount: "Trocar conta",
    sendFeedback: "Enviar feedback",
    feedbackPlaceholder: "Descreva o que aconteceu antes deste erro aparecer.",
    openGitHubIssue: "Abrir issue no GitHub",
  },
  "hi-IN": {
    genericTitle: "कुछ गलत हुआ",
    genericDetails: "एक अनपेक्षित त्रुटि हुई।",
    notFoundTitle: "पेज नहीं मिला",
    notFoundDetails: "यह पेज मौजूद नहीं है। इसे स्थानांतरित या हटाया गया हो सकता है।",
    statusTitle: (status: number) => `${status} त्रुटि`,
    goHome: "होम जाएं",
    switchAccount: "खाता बदलें",
    sendFeedback: "फ़ीडबैक भेजें",
    feedbackPlaceholder: "इस त्रुटि से पहले क्या हुआ, उसका वर्णन करें।",
    openGitHubIssue: "GitHub issue खोलें",
  },
  "ar-SA": {
    genericTitle: "حدث خطأ",
    genericDetails: "حدث خطأ غير متوقع.",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundDetails: "هذه الصفحة غير موجودة. ربما تم نقلها أو حذفها.",
    statusTitle: (status: number) => `خطأ ${status}`,
    goHome: "الذهاب إلى الرئيسية",
    switchAccount: "تبديل الحساب",
    sendFeedback: "إرسال الملاحظات",
    feedbackPlaceholder: "صف ما حدث قبل ظهور هذا الخطأ.",
    openGitHubIssue: "فتح مشكلة في GitHub",
  },
};

function errorCopy() {
  const lang =
    typeof document !== "undefined"
      ? document.documentElement.getAttribute("lang")
      : null;
  return (
    ERROR_COPY[(lang as keyof typeof ERROR_COPY) || "en-US"] ??
    ERROR_COPY["en-US"]
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const referenceAvailable =
    useRouteLoaderData<typeof loader>("root")?.canUseReference;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="agent-native-app-source-sha"
          content={__MAIL_APP_SOURCE__}
        />
        <meta
          name="agent-native-build-sha"
          content={
            import.meta.env.VITE_BUILD_SHA ||
            (typeof __AGENT_NATIVE_BUILD_ID__ === "string"
              ? __AGENT_NATIVE_BUILD_ID__
              : "unknown")
          }
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
        />
        <script
          data-agent-native-theme-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          data-mail-visual-theme-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: referenceAvailable
              ? VISUAL_THEME_INIT_SCRIPT
              : 'document.documentElement.dataset.themeFamily = "agent-native"',
          }}
        />
        <script
          data-mail-palette-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: PALETTE_INIT_SCRIPT }}
        />
        <script
          data-agent-native-locale-init
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }}
        />
        <link rel="icon" type="image/svg+xml" href={appPath("/favicon.svg")} />
        {/* guard:allow-raw-color — browser theme-color metadata requires a literal */}
        <meta name="theme-color" content="#111111" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="App" />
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

type WorkspaceRouteHandle = typeof import("./routes/workspace-layout").handle;

function isWorkspaceRouteHandle(
  handle: unknown,
): handle is WorkspaceRouteHandle {
  return (
    typeof handle === "object" &&
    handle !== null &&
    "mailWorkspaceAppProviders" in handle &&
    typeof handle.mailWorkspaceAppProviders === "function"
  );
}

export default function Root() {
  const workspace = useMatches()
    .map(({ handle }) => handle)
    .find(isWorkspaceRouteHandle);
  if (!workspace) return <Outlet />;
  const AppProviders = workspace.mailWorkspaceAppProviders;
  return (
    <AppProviders>
      <Outlet />
    </AppProviders>
  );
}

function useApplyThemeClass() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("dark") || root.classList.contains("light"))
      return;
    let stored: string | null = null;
    try {
      stored =
        localStorage.getItem(MAIL_THEME_STORAGE_KEY) ??
        localStorage.getItem("theme");
    } catch {}
    if (stored === "dark") {
      root.classList.add("dark");
    } else if (stored === "light") {
      root.classList.add("light");
    } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      root.classList.add("dark");
    }
  }, []);
}

export function ErrorBoundary() {
  useApplyThemeClass();
  const error = useRouteError();
  const pathname = useLocation().pathname;
  const copy = errorCopy();
  let status: number | null = null;
  let title = copy.genericTitle;
  let details = copy.genericDetails;
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (
      error.status === 404 ||
      (error.status === 400 && isMalformedThreadUrl(pathname))
    ) {
      status = 404;
      title = copy.notFoundTitle;
      details = copy.notFoundDetails;
    } else {
      title = copy.statusTitle(error.status);
      details = error.statusText || details;
    }
  } else if (
    typeof process !== "undefined" &&
    process.env.NODE_ENV !== "production" &&
    error instanceof Error
  ) {
    details = error.message;
    stack = error.stack;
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
        <Link
          to="/home"
          className="mt-6 inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 cursor-pointer"
        >
          {copy.goHome}
        </Link>
        {status === 404 && (
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-2 text-sm text-muted-foreground underline cursor-pointer"
          >
            {copy.switchAccount}
          </button>
        )}
        <Suspense fallback={null}>
          <ErrorReportActions
            appName="Mail"
            title={title}
            details={details}
            status={status}
            issueTitle={`Error screen: ${title}`}
            feedbackLabel={copy.sendFeedback}
            feedbackPlaceholder={copy.feedbackPlaceholder}
            githubLabel={copy.openGitHubIssue}
            className="mt-4"
          />
        </Suspense>
        {stack && (
          <pre className="mt-6 w-full text-left text-xs overflow-auto p-4 bg-muted rounded">
            <code>{stack}</code>
          </pre>
        )}
      </div>
    </main>
  );
}

export const shouldRevalidate: ShouldRevalidateFunction = () => false;

export function loader({ request }: { request: Request }) {
  return {
    modsOff: modsPinnedOff(),
    canUseReference: referenceSkinAvailable(request),
  };
}

import type { AuthDestinationCopy } from "@agent-native/core/shared/auth-page-types";

const VIEW_DESIGN_COPY: Record<string, AuthDestinationCopy> = {
  "en-US": {
    title: "View this design",
    subtitle: "Sign in or create an account to continue.",
  },
  "ar-SA": {
    title: "عرض هذا التصميم",
    subtitle: "سجّل الدخول أو أنشئ حسابًا للمتابعة.",
  },
  "de-DE": {
    title: "Dieses Design ansehen",
    subtitle: "Melde dich an oder erstelle ein Konto, um fortzufahren.",
  },
  "es-ES": {
    title: "Ver este diseño",
    subtitle: "Inicia sesión o crea una cuenta para continuar.",
  },
  "fr-FR": {
    title: "Voir cette création",
    subtitle: "Connectez-vous ou créez un compte pour continuer.",
  },
  "hi-IN": {
    title: "इस डिज़ाइन को देखें",
    subtitle: "जारी रखने के लिए साइन इन करें या खाता बनाएँ।",
  },
  "ja-JP": {
    title: "このデザインを表示",
    subtitle: "続けるにはサインインするか、アカウントを作成してください。",
  },
  "ko-KR": {
    title: "이 디자인 보기",
    subtitle: "계속하려면 로그인하거나 계정을 만드세요.",
  },
  "pt-BR": {
    title: "Ver este design",
    subtitle: "Entre ou crie uma conta para continuar.",
  },
  "zh-CN": {
    title: "查看此设计",
    subtitle: "登录或创建账户以继续。",
  },
  "zh-TW": {
    title: "檢視此設計",
    subtitle: "登入或建立帳戶以繼續。",
  },
};

const DESIGN_LINK_PATH = /^\/(?:design|present|visual-edit|share)\/[^/?#]/;

/**
 * Sign-in copy for a visitor who followed a link to a design. An `intent` comes
 * from someone already looking at the design who chose Save or Share.
 */
export function signInCopyForDesignLink(
  path: string,
): Record<string, AuthDestinationCopy> | undefined {
  if (!DESIGN_LINK_PATH.test(path)) return undefined;
  const { searchParams } = new URL(path, "https://agent-native.local");
  return searchParams.has("intent") ? undefined : VIEW_DESIGN_COPY;
}

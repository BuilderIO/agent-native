import { getAppConfig, resolveAppHomePath } from "../app-config/index.js";
import { getLocaleInitScript } from "../localization/server.js";
import {
  DEFAULT_LOCALE,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  localeDisplayName,
  type LocaleCode,
} from "../localization/shared.js";
import { NATIVE_AUTH_COPY } from "../shared/auth-copy.js";
import type {
  AuthDestinationCopy,
  AuthPageProps,
  AuthView,
  ResetPasswordPageProps,
} from "../shared/auth-page-types.js";
import { docsUrl } from "../shared/docs-url.js";
import {
  BETA_FORCE_QUERY_PARAM,
  BETA_FORCE_SESSION_STORAGE_KEY,
  BETA_OPT_OUT_DURATION_MS,
  BETA_OPT_OUT_QUERY_PARAM,
  BETA_OPT_OUT_STORAGE_KEY,
  ENVIRONMENT_BETA_HOSTS,
} from "../shared/environment-lanes.js";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../shared/password-policy.js";
import {
  isVerificationLinkInvalid,
  signInJourney,
} from "../shared/sign-in-journey.js";
import {
  AGENT_NATIVE_SOCIAL_IMAGE_ALT,
  AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  AGENT_NATIVE_SOCIAL_IMAGE_TYPE,
  AGENT_NATIVE_SOCIAL_IMAGE_WIDTH,
  withAgentNativeSocialImageCacheBuster,
} from "../shared/social-meta.js";
import {
  getAppBasePathFromViteEnv,
  normalizeAppBasePath,
} from "./app-base-path.js";
import {
  AUTH_MARKETING_LOCALE_COPY,
  type AuthMarketingLocaleCopy,
} from "./auth-marketing-locales.js";
import {
  resolveBuiltInAuthMarketing,
  resolveBuiltInAuthMarketingByName,
  resolveBuiltInAuthMarketingPresentation,
  resolveBuiltInAuthMarketingSlug,
  resolveBuiltInAuthMarketingSlugFromName,
  type AuthMarketingContent,
} from "./auth-marketing.js";
import { documentBuildIdMetaTag } from "./document-build-id.js";
import {
  resolveGoogleAuthMode,
  type GoogleAuthMode,
} from "./google-auth-mode.js";
import { hasGoogleSignInCredentials } from "./google-oauth-credentials.js";
import {
  isCanonicalIdentitySsoClientRequest,
  isCanonicalIdentitySsoClientConfigured,
  isIdentitySsoAvailableForRequest,
  isNetlifyDeployPermalinkIdentitySsoClientRequest,
} from "./identity-sso-store.js";
import { getPublicOAuthOrigin } from "./oauth-public-origin.js";
import { getWorkspaceGatewayReturnOrigin } from "./oauth-return-url.js";
import {
  getChatGptSignInClientId,
  hasChatGptSignInCredentials,
} from "./social-sign-in-providers.js";
import { signInDestinationPath } from "./ui-return.js";
function hasGoogleOAuth(): boolean {
  return hasGoogleSignInCredentials();
}

function isWorkspaceRuntime(): boolean {
  const workspace = getAppConfig().workspace;
  return (
    workspace.isWorkspace === true || typeof workspace.appsJson === "string"
  );
}

export function workspaceBasePathFromRequest(
  requestPath: string | undefined,
): string {
  if (!isWorkspaceRuntime() || !requestPath) return "";
  const pathname = requestPath.split(/[?#]/, 1)[0] || "/";
  const firstSegment = pathname.split("/").find(Boolean);
  if (
    !firstSegment ||
    firstSegment === "_agent-native" ||
    firstSegment === "api" ||
    firstSegment === "sign-in" ||
    firstSegment === "login" ||
    firstSegment === "signup"
  ) {
    return "";
  }
  return normalizeAppBasePath(`/${firstSegment}`);
}

function withAppBasePath(path: string, explicitBasePath?: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const basePath = explicitBasePath ?? getAppBasePathFromViteEnv();
  return `${basePath}${cleanPath}`;
}

const AGENT_NATIVE_TERMS_URL = "https://www.agent-native.com/terms";
const AGENT_NATIVE_PRIVACY_URL = "https://www.agent-native.com/privacy";
declare const __AGENT_NATIVE_BUILD_ID__: string | undefined;

function authClientBuildId(): string {
  const buildId =
    typeof __AGENT_NATIVE_BUILD_ID__ === "string"
      ? __AGENT_NATIVE_BUILD_ID__
      : (
          globalThis as typeof globalThis & {
            __AGENT_NATIVE_BUILD_ID__?: string;
          }
        ).__AGENT_NATIVE_BUILD_ID__;
  return (
    buildId?.trim() ||
    process.env.AGENT_NATIVE_BUILD_ID?.trim() || // config-ok: deploy metadata is compiled into the Nitro server
    ""
  );
}

function authClientAssetPath(appBasePath: string): string {
  const path = `${appBasePath}/assets/auth-client.js`;
  const buildId = authClientBuildId();
  return buildId ? `${path}?__an_build=${encodeURIComponent(buildId)}` : path;
}

function isBuilderPreviewLocalDevEnabled(): boolean {
  if (
    process.env.NODE_ENV !== "development" &&
    process.env.NODE_ENV !== "test"
  ) {
    return false;
  }
  return getAppConfig().auth.allowBuilderPreviewLocalDev;
}

const EN_AUTH_COPY = {
  ...NATIVE_AUTH_COPY["en-US"],
  languageLabel: "Language",
  systemLanguage: "System",
  pageTitleSignIn: "Sign in",
  pageTitleWelcome: "Welcome",
  welcomeTitle: "Welcome",
  signInTitle: "Sign in",
  welcomeBackTitle: "Welcome back",
  checkEmailTitle: "Check your email",
  resetPasswordTitle: "Reset password",
  createAccountSubtitle: "Create an account to get started",
  googleOnlySubtitle: "Use your workspace Google account to continue",
  signInSubtitle: "Sign in to your account",
  finishAccountSubtitle: "Finish creating your account",
  resetPasswordSubtitle: "Reset your password",
  upgradeCopy:
    "Continue signing in to attach this app to your account and migrate local data.",
  createAccount: "Create account",
  passwordMinPlaceholder: `At least ${PASSWORD_MIN_LENGTH} characters`,
  confirmPasswordPlaceholder: "Confirm password",
  magicLinkTitle: NATIVE_AUTH_COPY["en-US"].welcomeTitle,
  magicLinkSubtitle: NATIVE_AUTH_COPY["en-US"].welcomeSubtitle,
  signupProgress: "Signup progress",
  progressAccount: "Account",
  progressVerify: "Verify",
  progressStart: "Start",
  verificationSent: "Verification email sent",
  verifyCopyPrefix: "We sent a secure link to",
  verifyCopySuffix:
    ". Click it, return here, and this app will finish signing you in automatically.",
  verificationNote:
    "You can keep this tab open. If it has not refreshed after you come back, use Continue.",
  continue: "Continue",
  resendEmail: "Resend email",
  sendResetLink: "Send reset link",
  backToSignIn: "Back to sign in",
  localDevButton: "Continue as local dev",
  localDevDescription: "Only works in local development on this computer.",
  localDevHelp: "Learn about local development sign-in",
  localDevSigningIn: "Signing in locally…",
  localDevFailed: "Local development sign-in is unavailable.",
  localDevFullOptions: "Show full sign in options",
  localDevHideFullOptions: "Hide full sign in options",
  continueWithAgentNative: "Continue with Agent-Native",
  identitySsoHint:
    "Use the same verified email you use in your other Agent-Native apps.",
  openSource: "FREE & OPEN SOURCE",
  learnMore: "Learn more",
  useOwnGoogleClient: "Use your own Google OAuth client:",
  copyCommand: "Copy command",
  copied: "Copied",
  closeGoogleChoices: "Close Google sign-in choices",
  signInToContinue: "Sign in to continue.",
  finishSignInFailed:
    "We couldn't finish signing you in. Please sign in manually.",
  enterPasswordAfterVerification:
    "Enter your password after verifying your email.",
  finishSignInManually:
    "We couldn't finish signing you in automatically. Sign in to continue.",
  stillWaitingVerification:
    "Still waiting on verification. Click the link in your email, then try Continue again.",
  checkVerificationFailed:
    "We couldn't check your verification status. Please try again.",
  verificationLinkInvalid:
    "This verification link is invalid or expired. Request a new one.",
  checkingVerification: "Checking your verification...",
  sent: "Sent",
  sentVerification: "Sent a fresh verification link.",
  resendVerificationFailed:
    "We couldn't resend the verification email. Please try again.",
  networkErrorRetry:
    "We couldn't reach the server. Check your connection and try again.",
  networkErrorDashRetry:
    "We couldn't reach the server. Check your connection and try again.",
  passwordsMismatch: "Passwords do not match.",
  creatingAccount: "Creating account…",
  registrationFailed: "We couldn't create your account. Please try again.",
  deploySettingsMissingError:
    "Accounts are unavailable until this deployment is set up.",
  accountCreatedSigningIn: "Account created — signing you in…",
  emailVerifiedFinishing: "Email verified. Finishing sign-in...",
  emailVerifiedSignIn: "Email verified. Sign in to continue.",
  resetEmailSent: "If that email exists, a reset link is on its way.",
  resetEmailFailed:
    "We couldn't send a password reset email. Check your email and try again.",
  googleNotConfigured: "Google sign-in is not available right now.",
  migrateLocalFallback: "Continue signing in to migrate local data.",
  googlePopupHelp: "Allow popups for this site and try again",
};

const AUTH_LOCALE_COPY: Record<LocaleCode, typeof EN_AUTH_COPY> = {
  "en-US": EN_AUTH_COPY,
  "zh-CN": {
    ...NATIVE_AUTH_COPY["zh-CN"],
    languageLabel: "语言",
    systemLanguage: "系统",
    pageTitleSignIn: "登录",
    pageTitleWelcome: "欢迎",
    welcomeTitle: "欢迎",
    signInTitle: "登录",
    welcomeBackTitle: "欢迎回来",
    checkEmailTitle: "检查你的邮箱",
    resetPasswordTitle: "重置密码",
    createAccountSubtitle: "创建账户即可开始",
    googleOnlySubtitle: "使用你的工作区 Google 账户继续",
    signInSubtitle: "登录你的账户",
    finishAccountSubtitle: "完成账户创建",
    resetPasswordSubtitle: "重置你的密码",
    upgradeCopy: "继续登录，将此应用关联到你的账户并迁移本地数据。",
    createAccount: "创建账户",
    passwordMinPlaceholder: `至少 ${PASSWORD_MIN_LENGTH} 个字符`,
    confirmPasswordPlaceholder: "确认密码",
    magicLinkTitle: NATIVE_AUTH_COPY["zh-CN"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["zh-CN"].welcomeSubtitle,
    signupProgress: "注册进度",
    progressAccount: "账户",
    progressVerify: "验证",
    progressStart: "开始",
    verificationSent: "验证邮件已发送",
    verifyCopyPrefix: "我们已向",
    verifyCopySuffix: "发送安全链接。点击链接后回到这里，应用会自动完成登录。",
    verificationNote:
      "你可以保持此标签页打开。如果回来后没有自动刷新，请点击继续。",
    continue: "继续",
    resendEmail: "重新发送邮件",
    sendResetLink: "发送重置链接",
    backToSignIn: "返回登录",
    localDevButton: "以本地开发身份继续",
    localDevDescription: "仅在此计算机的本地开发环境中有效。",
    localDevHelp: "了解本地开发登录",
    localDevSigningIn: "正在本地登录…",
    localDevFailed: "本地开发登录不可用。",
    localDevFullOptions: "显示完整登录选项",
    localDevHideFullOptions: "隐藏完整登录选项",
    continueWithAgentNative: "使用 Agent-Native 继续",
    identitySsoHint: "使用你在其他 Agent-Native 应用中验证过的相同邮箱。",
    openSource: "100% 免费且开源",
    learnMore: "了解更多",
    useOwnGoogleClient: "使用你自己的 Google OAuth 客户端：",
    copyCommand: "复制命令",
    copied: "已复制",
    closeGoogleChoices: "关闭 Google 登录选项",
    signInToContinue: "登录以继续。",
    finishSignInFailed: "无法自动完成登录。",
    enterPasswordAfterVerification: "验证邮箱后请输入密码。",
    finishSignInManually: "无法自动完成登录。请登录以继续。",
    stillWaitingVerification:
      "仍在等待验证。请点击邮件中的链接，然后再次点击继续。",
    checkVerificationFailed: "无法检查验证状态。请重试。",
    verificationLinkInvalid: "此验证链接无效或已过期。请重新请求一个。",
    checkingVerification: "正在检查验证状态...",
    sent: "已发送",
    sentVerification: "新的验证链接已发送。",
    resendVerificationFailed: "无法重新发送验证邮件。",
    networkErrorRetry: "网络错误。请重试。",
    networkErrorDashRetry: "网络错误 — 请重试",
    passwordsMismatch: "两次输入的密码不一致",
    creatingAccount: "正在创建账户…",
    registrationFailed: "注册失败",
    deploySettingsMissingError: "此部署完成设置之前，账户不可用。",
    accountCreatedSigningIn: "账户已创建 — 正在登录…",
    emailVerifiedFinishing: "邮箱已验证。正在完成登录...",
    emailVerifiedSignIn: "邮箱已验证。请登录以继续。",
    resetEmailSent: "如果该邮箱存在，重置链接已在发送途中。",
    resetEmailFailed: "无法发送重置邮件。",
    googleNotConfigured: "Google OAuth 未配置。",
    migrateLocalFallback: "继续登录以迁移本地数据。",
    googlePopupHelp: "请允许此网站弹出窗口后重试",
  },
  "zh-TW": {
    ...NATIVE_AUTH_COPY["zh-TW"],
    languageLabel: "語言",
    systemLanguage: "系統",
    pageTitleSignIn: "登入",
    pageTitleWelcome: "歡迎",
    welcomeTitle: "歡迎",
    signInTitle: "登入",
    welcomeBackTitle: "歡迎回來",
    checkEmailTitle: "檢查你的電子郵件",
    resetPasswordTitle: "重設密碼",
    createAccountSubtitle: "建立帳號即可開始",
    googleOnlySubtitle: "使用你的工作區 Google 帳號繼續",
    signInSubtitle: "登入你的帳號",
    finishAccountSubtitle: "完成帳號建立",
    resetPasswordSubtitle: "重設你的密碼",
    upgradeCopy: "繼續登入，將此應用程式連結到你的帳號並遷移本機資料。",
    createAccount: "建立帳號",
    passwordMinPlaceholder: `至少 ${PASSWORD_MIN_LENGTH} 個字元`,
    confirmPasswordPlaceholder: "確認密碼",
    magicLinkTitle: NATIVE_AUTH_COPY["zh-TW"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["zh-TW"].welcomeSubtitle,
    signupProgress: "註冊進度",
    progressAccount: "帳號",
    progressVerify: "驗證",
    progressStart: "開始",
    verificationSent: "驗證郵件已送出",
    verifyCopyPrefix: "我們已將安全連結寄到",
    verifyCopySuffix: "。點擊連結後回到這裡，應用程式會自動完成登入。",
    verificationNote:
      "你可以保持此分頁開啟。如果回來後沒有自動重新整理，請點擊繼續。",
    continue: "繼續",
    resendEmail: "重新寄送郵件",
    sendResetLink: "寄送重設連結",
    backToSignIn: "返回登入",
    localDevButton: "以本機開發身分繼續",
    localDevDescription: "僅在這台電腦的本機開發環境中有效。",
    localDevHelp: "了解本機開發登入",
    localDevSigningIn: "正在本機登入…",
    localDevFailed: "本機開發登入無法使用。",
    localDevFullOptions: "顯示完整登入選項",
    localDevHideFullOptions: "隱藏完整登入選項",
    continueWithAgentNative: "使用 Agent-Native 繼續",
    identitySsoHint: "請使用你在其他 Agent-Native 應用中驗證過的相同電子郵件。",
    openSource: "100% 免費且開源",
    learnMore: "深入瞭解",
    useOwnGoogleClient: "使用你自己的 Google OAuth 用戶端：",
    copyCommand: "複製指令",
    copied: "已複製",
    closeGoogleChoices: "關閉 Google 登入選項",
    signInToContinue: "登入以繼續。",
    finishSignInFailed: "無法自動完成登入。",
    enterPasswordAfterVerification: "驗證電子郵件後請輸入密碼。",
    finishSignInManually: "無法自動完成登入。請登入以繼續。",
    stillWaitingVerification:
      "仍在等待驗證。請點擊郵件中的連結，然後再次點擊繼續。",
    checkVerificationFailed: "無法檢查驗證狀態。請重試。",
    verificationLinkInvalid: "此驗證連結無效或已過期。請重新索取。",
    checkingVerification: "正在檢查驗證狀態...",
    sent: "已送出",
    sentVerification: "新的驗證連結已送出。",
    resendVerificationFailed: "無法重新寄送驗證郵件。",
    networkErrorRetry: "網路錯誤。請重試。",
    networkErrorDashRetry: "網路錯誤 - 請重試",
    passwordsMismatch: "兩次輸入的密碼不一致",
    creatingAccount: "正在建立帳號...",
    registrationFailed: "註冊失敗",
    deploySettingsMissingError: "此部署完成設定之前，帳戶無法使用。",
    accountCreatedSigningIn: "帳號已建立，正在登入...",
    emailVerifiedFinishing: "電子郵件已驗證。正在完成登入...",
    emailVerifiedSignIn: "電子郵件已驗證。請登入以繼續。",
    resetEmailSent: "如果該電子郵件存在，重設連結已在寄送途中。",
    resetEmailFailed: "無法寄送重設郵件。",
    googleNotConfigured: "Google OAuth 尚未設定。",
    migrateLocalFallback: "繼續登入以遷移本機資料。",
    googlePopupHelp: "請允許此網站開啟彈出式視窗後重試",
  },
  "es-ES": {
    ...NATIVE_AUTH_COPY["es-ES"],
    languageLabel: "Idioma",
    systemLanguage: "Sistema",
    pageTitleSignIn: "Iniciar sesión",
    pageTitleWelcome: "Bienvenido",
    welcomeTitle: "Bienvenido",
    signInTitle: "Iniciar sesión",
    welcomeBackTitle: "Bienvenido de nuevo",
    checkEmailTitle: "Revisa tu email",
    resetPasswordTitle: "Restablecer contraseña",
    createAccountSubtitle: "Crea una cuenta para empezar",
    googleOnlySubtitle: "Usa tu cuenta de Google del espacio de trabajo",
    signInSubtitle: "Inicia sesión en tu cuenta",
    finishAccountSubtitle: "Termina de crear tu cuenta",
    resetPasswordSubtitle: "Restablece tu contraseña",
    upgradeCopy:
      "Sigue iniciando sesión para conectar esta app a tu cuenta y migrar datos locales.",
    createAccount: "Crear cuenta",
    passwordMinPlaceholder: `Al menos ${PASSWORD_MIN_LENGTH} caracteres`,
    confirmPasswordPlaceholder: "Confirmar contraseña",
    magicLinkTitle: NATIVE_AUTH_COPY["es-ES"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["es-ES"].welcomeSubtitle,
    signupProgress: "Progreso de registro",
    progressAccount: "Cuenta",
    progressVerify: "Verificar",
    progressStart: "Empezar",
    verificationSent: "Email de verificación enviado",
    verifyCopyPrefix: "Enviamos un enlace seguro a",
    verifyCopySuffix:
      ". Haz clic en él, vuelve aquí y esta app terminará de iniciar sesión automáticamente.",
    verificationNote:
      "Puedes dejar esta pestaña abierta. Si no se actualiza al volver, usa Continuar.",
    continue: "Continuar",
    resendEmail: "Reenviar email",
    sendResetLink: "Enviar enlace de restablecimiento",
    backToSignIn: "Volver a iniciar sesión",
    localDevButton: "Continuar como desarrollador local",
    localDevDescription: "Solo funciona en el desarrollo local de este equipo.",
    localDevHelp: "Más información sobre el inicio de sesión local",
    localDevSigningIn: "Iniciando sesión localmente…",
    localDevFailed:
      "El inicio de sesión de desarrollo local no está disponible.",
    localDevFullOptions: "Mostrar todas las opciones de inicio de sesión",
    localDevHideFullOptions: "Ocultar todas las opciones de inicio de sesión",
    continueWithAgentNative: "Continuar con Agent-Native",
    identitySsoHint:
      "Usa el mismo correo verificado que en tus otras apps de Agent-Native.",
    openSource: "100% gratis y de código abierto",
    learnMore: "Más información",
    useOwnGoogleClient: "Usa tu propio cliente de Google OAuth:",
    copyCommand: "Copiar comando",
    copied: "Copiado",
    closeGoogleChoices: "Cerrar opciones de inicio con Google",
    signInToContinue: "Inicia sesión para continuar.",
    finishSignInFailed: "No se pudo completar el inicio automáticamente.",
    enterPasswordAfterVerification:
      "Introduce tu contraseña después de verificar tu email.",
    finishSignInManually:
      "No se pudo completar el inicio automáticamente. Inicia sesión para continuar.",
    stillWaitingVerification:
      "Aún esperamos la verificación. Haz clic en el enlace del email y luego prueba Continuar de nuevo.",
    checkVerificationFailed:
      "No se pudo comprobar la verificación. Inténtalo de nuevo.",
    verificationLinkInvalid:
      "Este enlace de verificación no es válido o ha caducado. Solicita uno nuevo.",
    checkingVerification: "Comprobando tu verificación...",
    sent: "Enviado",
    sentVerification: "Se envió un nuevo enlace de verificación.",
    resendVerificationFailed: "No se pudo reenviar el email de verificación.",
    networkErrorRetry: "Error de red. Inténtalo de nuevo.",
    networkErrorDashRetry: "Error de red — inténtalo de nuevo",
    passwordsMismatch: "Las contraseñas no coinciden",
    creatingAccount: "Creando cuenta…",
    registrationFailed: "Error al registrarse",
    deploySettingsMissingError:
      "Las cuentas no estarán disponibles hasta que este despliegue esté configurado.",
    accountCreatedSigningIn: "Cuenta creada — iniciando sesión…",
    emailVerifiedFinishing: "Email verificado. Terminando inicio de sesión...",
    emailVerifiedSignIn: "Email verificado. Inicia sesión para continuar.",
    resetEmailSent:
      "Si ese email existe, el enlace de restablecimiento está en camino.",
    resetEmailFailed: "No se pudo enviar el email de restablecimiento.",
    googleNotConfigured: "Google OAuth no está configurado.",
    migrateLocalFallback: "Sigue iniciando sesión para migrar datos locales.",
    googlePopupHelp:
      "Permite ventanas emergentes para este sitio e inténtalo de nuevo",
  },
  "fr-FR": {
    ...NATIVE_AUTH_COPY["fr-FR"],
    languageLabel: "Langue",
    systemLanguage: "Système",
    pageTitleSignIn: "Connexion",
    pageTitleWelcome: "Bienvenue",
    welcomeTitle: "Bienvenue",
    signInTitle: "Connexion",
    welcomeBackTitle: "Bon retour",
    checkEmailTitle: "Vérifiez votre e-mail",
    resetPasswordTitle: "Réinitialiser le mot de passe",
    createAccountSubtitle: "Créez un compte pour commencer",
    googleOnlySubtitle: "Utilisez le compte Google de votre espace de travail",
    signInSubtitle: "Connectez-vous à votre compte",
    finishAccountSubtitle: "Terminez la création de votre compte",
    resetPasswordSubtitle: "Réinitialisez votre mot de passe",
    upgradeCopy:
      "Continuez la connexion pour associer cette app à votre compte et migrer les données locales.",
    createAccount: "Créer un compte",
    passwordMinPlaceholder: `Au moins ${PASSWORD_MIN_LENGTH} caractères`,
    confirmPasswordPlaceholder: "Confirmer le mot de passe",
    magicLinkTitle: NATIVE_AUTH_COPY["fr-FR"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["fr-FR"].welcomeSubtitle,
    signupProgress: "Progression de l'inscription",
    progressAccount: "Compte",
    progressVerify: "Vérifier",
    progressStart: "Démarrer",
    verificationSent: "E-mail de vérification envoyé",
    verifyCopyPrefix: "Nous avons envoyé un lien sécurisé à",
    verifyCopySuffix:
      ". Cliquez dessus, revenez ici, et cette app terminera automatiquement la connexion.",
    verificationNote:
      "Vous pouvez garder cet onglet ouvert. S'il ne s'actualise pas à votre retour, utilisez Continuer.",
    continue: "Continuer",
    resendEmail: "Renvoyer l'e-mail",
    sendResetLink: "Envoyer le lien de réinitialisation",
    backToSignIn: "Retour à la connexion",
    localDevButton: "Continuer comme développeur local",
    localDevDescription:
      "Fonctionne uniquement en développement local sur cet ordinateur.",
    localDevHelp: "En savoir plus sur la connexion locale",
    localDevSigningIn: "Connexion locale…",
    localDevFailed: "La connexion de développement local est indisponible.",
    localDevFullOptions: "Afficher toutes les options de connexion",
    localDevHideFullOptions: "Masquer toutes les options de connexion",
    continueWithAgentNative: "Continuer avec Agent-Native",
    identitySsoHint:
      "Utilisez la même adresse e-mail vérifiée que dans vos autres applications Agent-Native.",
    openSource: "100 % gratuit et open source",
    learnMore: "En savoir plus",
    useOwnGoogleClient: "Utilisez votre propre client Google OAuth :",
    copyCommand: "Copier la commande",
    copied: "Copié",
    closeGoogleChoices: "Fermer les choix de connexion Google",
    signInToContinue: "Connectez-vous pour continuer.",
    finishSignInFailed: "Impossible de terminer la connexion automatiquement.",
    enterPasswordAfterVerification:
      "Saisissez votre mot de passe après avoir vérifié votre e-mail.",
    finishSignInManually:
      "Impossible de terminer la connexion automatiquement. Connectez-vous pour continuer.",
    stillWaitingVerification:
      "La vérification est toujours en attente. Cliquez sur le lien dans votre e-mail, puis réessayez Continuer.",
    checkVerificationFailed:
      "Impossible de vérifier l'état. Veuillez réessayer.",
    verificationLinkInvalid:
      "Ce lien de vérification est invalide ou expiré. Demandez-en un nouveau.",
    checkingVerification: "Vérification en cours...",
    sent: "Envoyé",
    sentVerification: "Nouveau lien de vérification envoyé.",
    resendVerificationFailed:
      "Impossible de renvoyer l'e-mail de vérification.",
    networkErrorRetry: "Erreur réseau. Veuillez réessayer.",
    networkErrorDashRetry: "Erreur réseau — veuillez réessayer",
    passwordsMismatch: "Les mots de passe ne correspondent pas",
    creatingAccount: "Création du compte…",
    registrationFailed: "Échec de l'inscription",
    deploySettingsMissingError:
      "Les comptes sont indisponibles tant que ce déploiement n'est pas configuré.",
    accountCreatedSigningIn: "Compte créé — connexion en cours…",
    emailVerifiedFinishing: "E-mail vérifié. Connexion en cours...",
    emailVerifiedSignIn: "E-mail vérifié. Connectez-vous pour continuer.",
    resetEmailSent:
      "Si cet e-mail existe, un lien de réinitialisation est en route.",
    resetEmailFailed: "Impossible d'envoyer l'e-mail de réinitialisation.",
    googleNotConfigured: "Google OAuth n'est pas configuré.",
    migrateLocalFallback:
      "Continuez la connexion pour migrer les données locales.",
    googlePopupHelp: "Autorisez les fenêtres pop-up pour ce site et réessayez",
  },
  "de-DE": {
    ...NATIVE_AUTH_COPY["de-DE"],
    languageLabel: "Sprache",
    systemLanguage: "System",
    pageTitleSignIn: "Anmelden",
    pageTitleWelcome: "Willkommen",
    welcomeTitle: "Willkommen",
    signInTitle: "Anmelden",
    welcomeBackTitle: "Willkommen zurück",
    checkEmailTitle: "E-Mail prüfen",
    resetPasswordTitle: "Passwort zurücksetzen",
    createAccountSubtitle: "Erstelle ein Konto, um zu beginnen",
    googleOnlySubtitle: "Verwende dein Workspace-Google-Konto",
    signInSubtitle: "Melde dich bei deinem Konto an",
    finishAccountSubtitle: "Schließe die Kontoerstellung ab",
    resetPasswordSubtitle: "Setze dein Passwort zurück",
    upgradeCopy:
      "Melde dich weiter an, um diese App mit deinem Konto zu verbinden und lokale Daten zu migrieren.",
    createAccount: "Konto erstellen",
    passwordMinPlaceholder: `Mindestens ${PASSWORD_MIN_LENGTH} Zeichen`,
    confirmPasswordPlaceholder: "Passwort bestätigen",
    magicLinkTitle: NATIVE_AUTH_COPY["de-DE"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["de-DE"].welcomeSubtitle,
    signupProgress: "Registrierungsfortschritt",
    progressAccount: "Konto",
    progressVerify: "Prüfen",
    progressStart: "Start",
    verificationSent: "Bestätigungs-E-Mail gesendet",
    verifyCopyPrefix: "Wir haben einen sicheren Link gesendet an",
    verifyCopySuffix:
      ". Klicke darauf, kehre hierher zurück, und diese App meldet dich automatisch an.",
    verificationNote:
      "Du kannst diesen Tab geöffnet lassen. Wenn er nach deiner Rückkehr nicht aktualisiert wird, nutze Weiter.",
    continue: "Weiter",
    resendEmail: "E-Mail erneut senden",
    sendResetLink: "Reset-Link senden",
    backToSignIn: "Zurück zur Anmeldung",
    localDevButton: "Als lokale Entwicklung fortfahren",
    localDevDescription:
      "Funktioniert nur in der lokalen Entwicklung auf diesem Computer.",
    localDevHelp: "Mehr über die lokale Anmeldung erfahren",
    localDevSigningIn: "Lokale Anmeldung…",
    localDevFailed: "Die lokale Entwicklungsanmeldung ist nicht verfügbar.",
    localDevFullOptions: "Alle Anmeldeoptionen anzeigen",
    localDevHideFullOptions: "Alle Anmeldeoptionen ausblenden",
    continueWithAgentNative: "Mit Agent-Native fortfahren",
    identitySsoHint:
      "Verwende dieselbe bestätigte E-Mail-Adresse wie in deinen anderen Agent-Native-Apps.",
    openSource: "100 % kostenlos und Open Source",
    learnMore: "Mehr erfahren",
    useOwnGoogleClient: "Eigenen Google-OAuth-Client verwenden:",
    copyCommand: "Befehl kopieren",
    copied: "Kopiert",
    closeGoogleChoices: "Google-Anmeldeoptionen schließen",
    signInToContinue: "Melde dich an, um fortzufahren.",
    finishSignInFailed:
      "Die Anmeldung konnte nicht automatisch abgeschlossen werden.",
    enterPasswordAfterVerification:
      "Gib dein Passwort ein, nachdem du deine E-Mail bestätigt hast.",
    finishSignInManually:
      "Die Anmeldung konnte nicht automatisch abgeschlossen werden. Melde dich an, um fortzufahren.",
    stillWaitingVerification:
      "Die Bestätigung steht noch aus. Klicke auf den Link in deiner E-Mail und versuche Weiter erneut.",
    checkVerificationFailed:
      "Bestätigung konnte nicht geprüft werden. Bitte erneut versuchen.",
    verificationLinkInvalid:
      "Dieser Bestätigungslink ist ungültig oder abgelaufen. Fordere einen neuen an.",
    checkingVerification: "Bestätigung wird geprüft...",
    sent: "Gesendet",
    sentVerification: "Ein neuer Bestätigungslink wurde gesendet.",
    resendVerificationFailed:
      "Bestätigungs-E-Mail konnte nicht erneut gesendet werden.",
    networkErrorRetry: "Netzwerkfehler. Bitte erneut versuchen.",
    networkErrorDashRetry: "Netzwerkfehler — bitte erneut versuchen",
    passwordsMismatch: "Die Passwörter stimmen nicht überein",
    creatingAccount: "Konto wird erstellt…",
    registrationFailed: "Registrierung fehlgeschlagen",
    deploySettingsMissingError:
      "Konten sind nicht verfügbar, solange dieses Deployment nicht eingerichtet ist.",
    accountCreatedSigningIn: "Konto erstellt — Anmeldung läuft…",
    emailVerifiedFinishing: "E-Mail bestätigt. Anmeldung wird abgeschlossen...",
    emailVerifiedSignIn: "E-Mail bestätigt. Melde dich an, um fortzufahren.",
    resetEmailSent:
      "Falls diese E-Mail existiert, ist ein Reset-Link unterwegs.",
    resetEmailFailed: "Reset-E-Mail konnte nicht gesendet werden.",
    googleNotConfigured: "Google OAuth ist nicht konfiguriert.",
    migrateLocalFallback: "Melde dich weiter an, um lokale Daten zu migrieren.",
    googlePopupHelp: "Erlaube Pop-ups für diese Website und versuche es erneut",
  },
  "ja-JP": {
    ...NATIVE_AUTH_COPY["ja-JP"],
    languageLabel: "言語",
    systemLanguage: "システム",
    pageTitleSignIn: "サインイン",
    pageTitleWelcome: "ようこそ",
    welcomeTitle: "ようこそ",
    signInTitle: "サインイン",
    welcomeBackTitle: "おかえりなさい",
    checkEmailTitle: "メールを確認してください",
    resetPasswordTitle: "パスワードをリセット",
    createAccountSubtitle: "アカウントを作成して始めましょう",
    googleOnlySubtitle: "ワークスペースの Google アカウントで続行",
    signInSubtitle: "アカウントにサインイン",
    finishAccountSubtitle: "アカウント作成を完了",
    resetPasswordSubtitle: "パスワードをリセットします",
    upgradeCopy:
      "サインインを続けて、このアプリをアカウントに接続し、ローカルデータを移行します。",
    createAccount: "アカウントを作成",
    passwordMinPlaceholder: `${PASSWORD_MIN_LENGTH} 文字以上`,
    confirmPasswordPlaceholder: "パスワードを確認",
    magicLinkTitle: NATIVE_AUTH_COPY["ja-JP"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["ja-JP"].welcomeSubtitle,
    signupProgress: "登録の進行状況",
    progressAccount: "アカウント",
    progressVerify: "確認",
    progressStart: "開始",
    verificationSent: "確認メールを送信しました",
    verifyCopyPrefix: "安全なリンクを送信しました:",
    verifyCopySuffix:
      "。リンクをクリックしてここに戻ると、このアプリが自動的にサインインを完了します。",
    verificationNote:
      "このタブは開いたままで構いません。戻っても更新されない場合は、続行を押してください。",
    continue: "続行",
    resendEmail: "メールを再送信",
    sendResetLink: "リセットリンクを送信",
    backToSignIn: "サインインに戻る",
    localDevButton: "ローカル開発として続行",
    localDevDescription: "このコンピューターのローカル開発でのみ利用できます。",
    localDevHelp: "ローカル開発サインインについて詳しく見る",
    localDevSigningIn: "ローカルでサインイン中…",
    localDevFailed: "ローカル開発のサインインは利用できません。",
    localDevFullOptions: "完全なサインイン オプションを表示",
    localDevHideFullOptions: "サインイン オプションを非表示",
    continueWithAgentNative: "Agent-Native で続行",
    identitySsoHint:
      "他の Agent-Native アプリで確認済みの同じメールアドレスを使用してください。",
    openSource: "100% 無料でオープンソース",
    learnMore: "詳細を見る",
    useOwnGoogleClient: "自分の Google OAuth クライアントを使用:",
    copyCommand: "コマンドをコピー",
    copied: "コピーしました",
    closeGoogleChoices: "Google サインインの選択肢を閉じる",
    signInToContinue: "続行するにはサインインしてください。",
    finishSignInFailed: "サインインを自動で完了できませんでした。",
    enterPasswordAfterVerification:
      "メールを確認した後、パスワードを入力してください。",
    finishSignInManually:
      "サインインを自動で完了できませんでした。続行するにはサインインしてください。",
    stillWaitingVerification:
      "まだ確認待ちです。メール内のリンクをクリックしてから、もう一度続行してください。",
    checkVerificationFailed:
      "確認状態をチェックできませんでした。もう一度お試しください。",
    verificationLinkInvalid:
      "この確認リンクは無効か期限切れです。新しいリンクをリクエストしてください。",
    checkingVerification: "確認状態をチェック中...",
    sent: "送信済み",
    sentVerification: "新しい確認リンクを送信しました。",
    resendVerificationFailed: "確認メールを再送信できませんでした。",
    networkErrorRetry: "ネットワークエラーです。もう一度お試しください。",
    networkErrorDashRetry: "ネットワークエラー — もう一度お試しください",
    passwordsMismatch: "パスワードが一致しません",
    creatingAccount: "アカウントを作成中…",
    registrationFailed: "登録に失敗しました",
    deploySettingsMissingError:
      "このデプロイの設定が完了するまで、アカウントは利用できません。",
    accountCreatedSigningIn: "アカウントを作成しました — サインイン中…",
    emailVerifiedFinishing: "メールを確認しました。サインインを完了中...",
    emailVerifiedSignIn:
      "メールを確認しました。続行するにはサインインしてください。",
    resetEmailSent: "そのメールが存在する場合、リセットリンクを送信しました。",
    resetEmailFailed: "リセットメールを送信できませんでした。",
    googleNotConfigured: "Google OAuth が設定されていません。",
    migrateLocalFallback: "サインインを続けてローカルデータを移行します。",
    googlePopupHelp:
      "このサイトのポップアップを許可してから、もう一度お試しください",
  },
  "ko-KR": {
    ...NATIVE_AUTH_COPY["ko-KR"],
    languageLabel: "언어",
    systemLanguage: "시스템",
    pageTitleSignIn: "로그인",
    pageTitleWelcome: "환영합니다",
    welcomeTitle: "환영합니다",
    signInTitle: "로그인",
    welcomeBackTitle: "다시 오신 것을 환영합니다",
    checkEmailTitle: "이메일을 확인하세요",
    resetPasswordTitle: "비밀번호 재설정",
    createAccountSubtitle: "계정을 만들고 시작하세요",
    googleOnlySubtitle: "워크스페이스 Google 계정으로 계속하기",
    signInSubtitle: "계정에 로그인하세요",
    finishAccountSubtitle: "계정 생성을 완료하세요",
    resetPasswordSubtitle: "비밀번호를 재설정하세요",
    upgradeCopy:
      "계속 로그인하여 이 앱을 계정에 연결하고 로컬 데이터를 마이그레이션하세요.",
    createAccount: "계정 만들기",
    passwordMinPlaceholder: `${PASSWORD_MIN_LENGTH}자 이상`,
    confirmPasswordPlaceholder: "비밀번호 확인",
    magicLinkTitle: NATIVE_AUTH_COPY["ko-KR"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["ko-KR"].welcomeSubtitle,
    signupProgress: "가입 진행 상황",
    progressAccount: "계정",
    progressVerify: "확인",
    progressStart: "시작",
    verificationSent: "확인 이메일을 보냈습니다",
    verifyCopyPrefix: "보안 링크를 보냈습니다:",
    verifyCopySuffix:
      ". 링크를 클릭하고 여기로 돌아오면 이 앱이 자동으로 로그인을 완료합니다.",
    verificationNote:
      "이 탭을 열어 두어도 됩니다. 돌아온 뒤 새로고침되지 않으면 계속을 누르세요.",
    continue: "계속",
    resendEmail: "이메일 다시 보내기",
    sendResetLink: "재설정 링크 보내기",
    backToSignIn: "로그인으로 돌아가기",
    localDevButton: "로컬 개발자로 계속",
    localDevDescription: "이 컴퓨터의 로컬 개발 환경에서만 작동합니다.",
    localDevHelp: "로컬 개발 로그인 자세히 보기",
    localDevSigningIn: "로컬로 로그인하는 중…",
    localDevFailed: "로컬 개발 로그인을 사용할 수 없습니다.",
    localDevFullOptions: "전체 로그인 옵션 보기",
    localDevHideFullOptions: "전체 로그인 옵션 숨기기",
    continueWithAgentNative: "Agent-Native로 계속",
    identitySsoHint:
      "다른 Agent-Native 앱에서 인증한 것과 같은 이메일 주소를 사용하세요.",
    openSource: "100% 무료 오픈 소스",
    learnMore: "자세히 알아보기",
    useOwnGoogleClient: "내 Google OAuth 클라이언트 사용:",
    copyCommand: "명령 복사",
    copied: "복사됨",
    closeGoogleChoices: "Google 로그인 선택 닫기",
    signInToContinue: "계속하려면 로그인하세요.",
    finishSignInFailed: "자동으로 로그인을 완료할 수 없습니다.",
    enterPasswordAfterVerification: "이메일을 확인한 후 비밀번호를 입력하세요.",
    finishSignInManually:
      "자동으로 로그인을 완료할 수 없습니다. 계속하려면 로그인하세요.",
    stillWaitingVerification:
      "아직 확인을 기다리고 있습니다. 이메일의 링크를 클릭한 뒤 계속을 다시 눌러주세요.",
    checkVerificationFailed: "확인 상태를 확인할 수 없습니다. 다시 시도하세요.",
    verificationLinkInvalid:
      "이 인증 링크가 유효하지 않거나 만료되었습니다. 새 링크를 요청하세요.",
    checkingVerification: "확인 상태 확인 중...",
    sent: "보냄",
    sentVerification: "새 확인 링크를 보냈습니다.",
    resendVerificationFailed: "확인 이메일을 다시 보낼 수 없습니다.",
    networkErrorRetry: "네트워크 오류입니다. 다시 시도하세요.",
    networkErrorDashRetry: "네트워크 오류 — 다시 시도하세요",
    passwordsMismatch: "비밀번호가 일치하지 않습니다",
    creatingAccount: "계정 생성 중…",
    registrationFailed: "가입 실패",
    deploySettingsMissingError:
      "이 배포의 설정이 완료될 때까지 계정을 사용할 수 없습니다.",
    accountCreatedSigningIn: "계정 생성됨 — 로그인 중…",
    emailVerifiedFinishing: "이메일 확인됨. 로그인 완료 중...",
    emailVerifiedSignIn: "이메일 확인됨. 계속하려면 로그인하세요.",
    resetEmailSent: "해당 이메일이 있으면 재설정 링크가 발송됩니다.",
    resetEmailFailed: "재설정 이메일을 보낼 수 없습니다.",
    googleNotConfigured: "Google OAuth가 구성되지 않았습니다.",
    migrateLocalFallback: "계속 로그인하여 로컬 데이터를 마이그레이션하세요.",
    googlePopupHelp: "이 사이트의 팝업을 허용한 뒤 다시 시도하세요",
  },
  "pt-BR": {
    ...NATIVE_AUTH_COPY["pt-BR"],
    languageLabel: "Idioma",
    systemLanguage: "Sistema",
    pageTitleSignIn: "Entrar",
    pageTitleWelcome: "Boas-vindas",
    welcomeTitle: "Boas-vindas",
    signInTitle: "Entrar",
    welcomeBackTitle: "Bem-vindo de volta",
    checkEmailTitle: "Confira seu email",
    resetPasswordTitle: "Redefinir senha",
    createAccountSubtitle: "Crie uma conta para começar",
    googleOnlySubtitle: "Use sua conta Google do workspace para continuar",
    signInSubtitle: "Entre na sua conta",
    finishAccountSubtitle: "Finalize a criação da sua conta",
    resetPasswordSubtitle: "Redefina sua senha",
    upgradeCopy:
      "Continue entrando para conectar este app à sua conta e migrar dados locais.",
    createAccount: "Criar conta",
    passwordMinPlaceholder: `Pelo menos ${PASSWORD_MIN_LENGTH} caracteres`,
    confirmPasswordPlaceholder: "Confirmar senha",
    magicLinkTitle: NATIVE_AUTH_COPY["pt-BR"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["pt-BR"].welcomeSubtitle,
    signupProgress: "Progresso do cadastro",
    progressAccount: "Conta",
    progressVerify: "Verificar",
    progressStart: "Começar",
    verificationSent: "Email de verificação enviado",
    verifyCopyPrefix: "Enviamos um link seguro para",
    verifyCopySuffix:
      ". Clique nele, volte aqui e este app terminará o login automaticamente.",
    verificationNote:
      "Você pode manter esta aba aberta. Se ela não atualizar quando você voltar, use Continuar.",
    continue: "Continuar",
    resendEmail: "Reenviar email",
    sendResetLink: "Enviar link de redefinição",
    backToSignIn: "Voltar para entrar",
    localDevButton: "Continuar como desenvolvedor local",
    localDevDescription:
      "Funciona apenas no desenvolvimento local deste computador.",
    localDevHelp: "Saiba mais sobre o login de desenvolvimento local",
    localDevSigningIn: "Entrando localmente…",
    localDevFailed: "O login de desenvolvimento local não está disponível.",
    localDevFullOptions: "Mostrar todas as opções de login",
    localDevHideFullOptions: "Ocultar todas as opções de login",
    continueWithAgentNative: "Continuar com Agent-Native",
    identitySsoHint:
      "Use o mesmo email verificado nos outros apps Agent-Native.",
    openSource: "100% grátis e open source",
    learnMore: "Saiba mais",
    useOwnGoogleClient: "Use seu próprio cliente Google OAuth:",
    copyCommand: "Copiar comando",
    copied: "Copiado",
    closeGoogleChoices: "Fechar opções de login com Google",
    signInToContinue: "Entre para continuar.",
    finishSignInFailed: "Não foi possível concluir o login automaticamente.",
    enterPasswordAfterVerification:
      "Digite sua senha depois de verificar seu email.",
    finishSignInManually:
      "Não foi possível concluir o login automaticamente. Entre para continuar.",
    stillWaitingVerification:
      "Ainda estamos aguardando a verificação. Clique no link do email e tente Continuar novamente.",
    checkVerificationFailed: "Não foi possível verificar. Tente novamente.",
    verificationLinkInvalid:
      "Este link de verificação é inválido ou expirou. Solicite um novo.",
    checkingVerification: "Verificando sua confirmação...",
    sent: "Enviado",
    sentVerification: "Enviamos um novo link de verificação.",
    resendVerificationFailed:
      "Não foi possível reenviar o email de verificação.",
    networkErrorRetry: "Erro de rede. Tente novamente.",
    networkErrorDashRetry: "Erro de rede — tente novamente",
    passwordsMismatch: "As senhas não conferem",
    creatingAccount: "Criando conta…",
    registrationFailed: "Falha no cadastro",
    deploySettingsMissingError:
      "As contas ficam indisponíveis até que esta implantação esteja configurada.",
    accountCreatedSigningIn: "Conta criada — entrando…",
    emailVerifiedFinishing: "Email verificado. Concluindo login...",
    emailVerifiedSignIn: "Email verificado. Entre para continuar.",
    resetEmailSent:
      "Se esse email existir, um link de redefinição está a caminho.",
    resetEmailFailed: "Não foi possível enviar o email de redefinição.",
    googleNotConfigured: "Google OAuth não está configurado.",
    migrateLocalFallback: "Continue entrando para migrar dados locais.",
    googlePopupHelp: "Permita pop-ups para este site e tente novamente",
  },
  "hi-IN": {
    ...NATIVE_AUTH_COPY["hi-IN"],
    languageLabel: "भाषा",
    systemLanguage: "सिस्टम",
    pageTitleSignIn: "साइन इन",
    pageTitleWelcome: "स्वागत है",
    welcomeTitle: "स्वागत है",
    signInTitle: "साइन इन",
    welcomeBackTitle: "वापस स्वागत है",
    checkEmailTitle: "अपना ईमेल देखें",
    resetPasswordTitle: "पासवर्ड रीसेट करें",
    createAccountSubtitle: "शुरू करने के लिए खाता बनाएं",
    googleOnlySubtitle: "जारी रखने के लिए अपना workspace Google खाता उपयोग करें",
    signInSubtitle: "अपने खाते में साइन इन करें",
    finishAccountSubtitle: "अपना खाता बनाना पूरा करें",
    resetPasswordSubtitle: "अपना पासवर्ड रीसेट करें",
    upgradeCopy:
      "इस ऐप को अपने खाते से जोड़ने और स्थानीय डेटा माइग्रेट करने के लिए साइन इन जारी रखें।",
    createAccount: "खाता बनाएं",
    passwordMinPlaceholder: `कम से कम ${PASSWORD_MIN_LENGTH} अक्षर`,
    confirmPasswordPlaceholder: "पासवर्ड की पुष्टि करें",
    magicLinkTitle: NATIVE_AUTH_COPY["hi-IN"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["hi-IN"].welcomeSubtitle,
    signupProgress: "साइनअप प्रगति",
    progressAccount: "खाता",
    progressVerify: "सत्यापित करें",
    progressStart: "शुरू करें",
    verificationSent: "सत्यापन ईमेल भेजा गया",
    verifyCopyPrefix: "हमने एक सुरक्षित लिंक भेजा है",
    verifyCopySuffix:
      "पर। लिंक खोलें, यहां वापस आएं, और यह ऐप अपने आप आपका साइन इन पूरा करेगा।",
    verificationNote:
      "आप यह टैब खुला रख सकते हैं। वापस आने पर अगर यह refresh नहीं होता है, तो Continue दबाएं।",
    continue: "जारी रखें",
    resendEmail: "ईमेल फिर भेजें",
    sendResetLink: "रीसेट लिंक भेजें",
    backToSignIn: "साइन इन पर वापस जाएं",
    localDevButton: "स्थानीय डेवलपर के रूप में जारी रखें",
    localDevDescription: "यह केवल इस कंप्यूटर के स्थानीय विकास में काम करता है।",
    localDevHelp: "स्थानीय विकास साइन-इन के बारे में जानें",
    localDevSigningIn: "स्थानीय रूप से साइन इन हो रहा है…",
    localDevFailed: "स्थानीय विकास साइन-इन उपलब्ध नहीं है।",
    localDevFullOptions: "साइन-इन के सभी विकल्प दिखाएं",
    localDevHideFullOptions: "साइन-इन के सभी विकल्प छिपाएं",
    continueWithAgentNative: "Agent-Native के साथ जारी रखें",
    identitySsoHint:
      "दूसरे Agent-Native ऐप्स में सत्यापित किया गया वही ईमेल इस्तेमाल करें।",
    openSource: "100% मुफ्त और open source",
    learnMore: "और जानें",
    useOwnGoogleClient: "अपना Google OAuth client उपयोग करें:",
    copyCommand: "कमांड कॉपी करें",
    copied: "कॉपी हो गया",
    closeGoogleChoices: "Google साइन-इन विकल्प बंद करें",
    signInToContinue: "जारी रखने के लिए साइन इन करें।",
    finishSignInFailed: "साइन इन अपने आप पूरा नहीं हो सका।",
    enterPasswordAfterVerification: "ईमेल सत्यापित करने के बाद अपना पासवर्ड दर्ज करें।",
    finishSignInManually:
      "साइन इन अपने आप पूरा नहीं हो सका। जारी रखने के लिए साइन इन करें।",
    stillWaitingVerification:
      "सत्यापन का इंतजार है। ईमेल में लिंक खोलें, फिर Continue दोबारा दबाएं।",
    checkVerificationFailed: "सत्यापन जांच नहीं हो सकी। कृपया फिर कोशिश करें।",
    verificationLinkInvalid:
      "यह सत्यापन लिंक अमान्य या समाप्त हो गया है। नया लिंक मांगें।",
    checkingVerification: "आपका सत्यापन जांच रहे हैं...",
    sent: "भेजा गया",
    sentVerification: "नया सत्यापन लिंक भेजा गया।",
    resendVerificationFailed: "सत्यापन ईमेल फिर नहीं भेजा जा सका।",
    networkErrorRetry: "नेटवर्क त्रुटि। कृपया फिर कोशिश करें।",
    networkErrorDashRetry: "नेटवर्क त्रुटि — कृपया फिर कोशिश करें",
    passwordsMismatch: "पासवर्ड मेल नहीं खाते",
    creatingAccount: "खाता बनाया जा रहा है…",
    registrationFailed: "रजिस्ट्रेशन असफल",
    deploySettingsMissingError:
      "जब तक यह डिप्लॉयमेंट सेट अप नहीं होता, अकाउंट उपलब्ध नहीं हैं।",
    accountCreatedSigningIn: "खाता बन गया — साइन इन हो रहा है…",
    emailVerifiedFinishing: "ईमेल सत्यापित। साइन इन पूरा हो रहा है...",
    emailVerifiedSignIn: "ईमेल सत्यापित। जारी रखने के लिए साइन इन करें।",
    resetEmailSent: "अगर वह ईमेल मौजूद है, तो reset लिंक भेजा जा रहा है।",
    resetEmailFailed: "रीसेट ईमेल नहीं भेजा जा सका।",
    googleNotConfigured: "Google OAuth configured नहीं है।",
    migrateLocalFallback: "स्थानीय डेटा माइग्रेट करने के लिए साइन इन जारी रखें।",
    googlePopupHelp: "इस साइट के लिए pop-ups allow करें और फिर कोशिश करें",
  },
  "ar-SA": {
    ...NATIVE_AUTH_COPY["ar-SA"],
    languageLabel: "اللغة",
    systemLanguage: "النظام",
    pageTitleSignIn: "تسجيل الدخول",
    pageTitleWelcome: "مرحبًا",
    welcomeTitle: "مرحبًا",
    signInTitle: "تسجيل الدخول",
    welcomeBackTitle: "مرحبًا بعودتك",
    checkEmailTitle: "تحقق من بريدك الإلكتروني",
    resetPasswordTitle: "إعادة تعيين كلمة المرور",
    createAccountSubtitle: "أنشئ حسابًا للبدء",
    googleOnlySubtitle: "استخدم حساب Google الخاص بمساحة العمل للمتابعة",
    signInSubtitle: "سجّل الدخول إلى حسابك",
    finishAccountSubtitle: "أكمل إنشاء حسابك",
    resetPasswordSubtitle: "أعد تعيين كلمة المرور",
    upgradeCopy:
      "تابع تسجيل الدخول لربط هذا التطبيق بحسابك وترحيل البيانات المحلية.",
    createAccount: "إنشاء حساب",
    passwordMinPlaceholder: `${PASSWORD_MIN_LENGTH} أحرف على الأقل`,
    confirmPasswordPlaceholder: "تأكيد كلمة المرور",
    magicLinkTitle: NATIVE_AUTH_COPY["ar-SA"].welcomeTitle,
    magicLinkSubtitle: NATIVE_AUTH_COPY["ar-SA"].welcomeSubtitle,
    signupProgress: "تقدم التسجيل",
    progressAccount: "الحساب",
    progressVerify: "التحقق",
    progressStart: "البدء",
    verificationSent: "تم إرسال رسالة التحقق",
    verifyCopyPrefix: "أرسلنا رابطًا آمنًا إلى",
    verifyCopySuffix:
      ". افتحه، ثم عُد إلى هنا وسيكمل هذا التطبيق تسجيل دخولك تلقائيًا.",
    verificationNote:
      "يمكنك إبقاء هذه النافذة مفتوحة. إذا لم يتم التحديث بعد عودتك، استخدم متابعة.",
    continue: "متابعة",
    resendEmail: "إعادة إرسال البريد",
    sendResetLink: "إرسال رابط إعادة التعيين",
    backToSignIn: "العودة إلى تسجيل الدخول",
    localDevButton: "المتابعة كمطور محلي",
    localDevDescription: "يعمل فقط أثناء التطوير المحلي على هذا الكمبيوتر.",
    localDevHelp: "تعرف على تسجيل دخول التطوير المحلي",
    localDevSigningIn: "جارٍ تسجيل الدخول محليًا…",
    localDevFailed: "تسجيل دخول التطوير المحلي غير متاح.",
    localDevFullOptions: "عرض خيارات تسجيل الدخول الكاملة",
    localDevHideFullOptions: "إخفاء خيارات تسجيل الدخول الكاملة",
    continueWithAgentNative: "المتابعة باستخدام Agent-Native",
    identitySsoHint:
      "استخدم عنوان البريد الإلكتروني نفسه الذي تم التحقق منه في تطبيقات Agent-Native الأخرى.",
    openSource: "مجاني ومفتوح المصدر 100%",
    learnMore: "معرفة المزيد",
    useOwnGoogleClient: "استخدم عميل Google OAuth الخاص بك:",
    copyCommand: "نسخ الأمر",
    copied: "تم النسخ",
    closeGoogleChoices: "إغلاق خيارات تسجيل الدخول عبر Google",
    signInToContinue: "سجّل الدخول للمتابعة.",
    finishSignInFailed: "تعذر إكمال تسجيل الدخول تلقائيًا.",
    enterPasswordAfterVerification:
      "أدخل كلمة المرور بعد التحقق من بريدك الإلكتروني.",
    finishSignInManually:
      "تعذر إكمال تسجيل الدخول تلقائيًا. سجّل الدخول للمتابعة.",
    stillWaitingVerification:
      "ما زلنا ننتظر التحقق. افتح الرابط في بريدك الإلكتروني ثم جرّب متابعة مرة أخرى.",
    checkVerificationFailed: "تعذر التحقق من الحالة. حاول مرة أخرى.",
    verificationLinkInvalid:
      "رابط التحقق هذا غير صالح أو منتهي الصلاحية. اطلب رابطًا جديدًا.",
    checkingVerification: "جارٍ التحقق من حالتك...",
    sent: "تم الإرسال",
    sentVerification: "تم إرسال رابط تحقق جديد.",
    resendVerificationFailed: "تعذر إعادة إرسال رسالة التحقق.",
    networkErrorRetry: "خطأ في الشبكة. حاول مرة أخرى.",
    networkErrorDashRetry: "خطأ في الشبكة — حاول مرة أخرى",
    passwordsMismatch: "كلمتا المرور غير متطابقتين",
    creatingAccount: "جارٍ إنشاء الحساب…",
    registrationFailed: "فشل التسجيل",
    deploySettingsMissingError:
      "الحسابات غير متاحة إلى أن يكتمل إعداد عملية النشر هذه.",
    accountCreatedSigningIn: "تم إنشاء الحساب — جارٍ تسجيل الدخول…",
    emailVerifiedFinishing: "تم التحقق من البريد. جارٍ إكمال تسجيل الدخول...",
    emailVerifiedSignIn: "تم التحقق من البريد. سجّل الدخول للمتابعة.",
    resetEmailSent: "إذا كان هذا البريد موجودًا، فسيصل رابط إعادة التعيين.",
    resetEmailFailed: "تعذر إرسال بريد إعادة التعيين.",
    googleNotConfigured: "لم يتم إعداد Google OAuth.",
    migrateLocalFallback: "تابع تسجيل الدخول لترحيل البيانات المحلية.",
    googlePopupHelp: "اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى",
  },
};

export interface SignupLegalNoticeOptions {
  termsUrl: string;
  privacyUrl: string;
  termsLabel?: string;
  privacyLabel?: string;
  prefix?: string;
  connector?: string;
  suffix?: string;
}

function normalizeRequestHostname(host: string | undefined): string {
  const firstHost = host?.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!firstHost) return "";
  if (firstHost.startsWith("[")) {
    const close = firstHost.indexOf("]");
    return close > 0 ? firstHost.slice(1, close) : firstHost;
  }
  return firstHost.replace(/:\d+$/, "");
}

function isAgentNativeHostedHost(host: string | undefined): boolean {
  const hostname = normalizeRequestHostname(host);
  return (
    hostname === "agent-native.com" || hostname.endsWith(".agent-native.com")
  );
}

export interface OnboardingHtmlOptions {
  builderSignupEnabled?: boolean;
  googleOnly?: boolean;
  googleScopes?: string[];
  authMode?: "magic-link" | "password";
  initialPrompt?: boolean;
  marketing?:
    | false
    | {
        appName: string;
        tagline: string;
        description?: string;
        features?: string[];
        learnMoreUrl?: string;
      };
  requestHost?: string;
  /** @deprecated Browser SSO was removed. The fields are retained for patch compatibility. */
  identitySsoRequestHost?: string;
  /** @deprecated Browser SSO was removed. The field is retained for patch compatibility. */
  identitySsoRequestProtocol?: string;
  requestPath?: string;
  requestOrigin?: string;
  signupLegalNotice?: SignupLegalNoticeOptions | false;
  googleAuthMode?: GoogleAuthMode;
  renderSignInPage?: (props: AuthPageProps) => string | undefined;
  /** Trusted HTML appended to the sign-in document head. */
  authHeadHtml?: string;
  /**
   * Heading and subtitle by locale for the page the visitor returns to after
   * sign-in, in place of the welcome heading. `path` is a validated path in
   * this app, or in its UI on a trusted origin, without the app's base path.
   * Fixed copy only: the sign-in document is cached for everyone, so nothing in
   * it may come from the path itself.
   */
  signInDestinationCopy?: (
    path: string,
  ) => Record<string, AuthDestinationCopy> | undefined;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function initialAuthView(
  opts: OnboardingHtmlOptions,
  authMode: OnboardingHtmlOptions["authMode"],
  googleOnly: boolean,
): AuthView {
  if (googleOnly) return "googleOnly";
  if (authMode === "magic-link") return "magicLink";
  try {
    const url = new URL(opts.requestPath ?? "/", "https://agent-native.local");
    if (
      url.searchParams.has("verified") ||
      isVerificationLinkInvalid(url.searchParams.get("error"))
    ) {
      return "login";
    }
    const requestedView = url.searchParams.get("tab");
    if (requestedView === "login" || requestedView === "signup") {
      return requestedView;
    }
    if (url.searchParams.get("c")) return "login";
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    // A sign-in request is a sign-in request: /sign-in used to fall through to
    // the signup form, so an existing user who asked to sign in was shown
    // "Create an account" (QA AUTH-08).
    if (pathname.endsWith("/sign-in") || pathname.endsWith("/login"))
      return "login";
    if (pathname.endsWith("/signup")) return "signup";
  } catch (error) {
    // coercion-ok: malformed paths use the public signup state; no session data is inferred.
    void error;
  }
  return "signup";
}

function serializeAuthPageData(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("&", "\\u0026")
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

export function getOnboardingHtml(opts: OnboardingHtmlOptions = {}): string {
  const showGoogle = hasGoogleOAuth();
  const showChatgpt = hasChatGptSignInCredentials();
  const chatgptClientId = getChatGptSignInClientId();
  const googleOnly = !!opts.googleOnly;
  const authMode = opts.authMode ?? "password";
  const simplifiedAuth = opts.initialPrompt === true;
  const configuredAppBasePath = getAppBasePathFromViteEnv();
  const appBasePath =
    configuredAppBasePath || workspaceBasePathFromRequest(opts.requestPath);
  const appHomePath = resolveAppHomePath(
    getAppConfig().app,
    getAppConfig().workspace,
  );
  const requestUrl = new URL(
    opts.requestPath || `${appBasePath}/`,
    "https://agent-native.local",
  );
  const requestPathname = requestUrl.pathname;
  const isRootRequest =
    requestPathname === appBasePath || requestPathname === `${appBasePath}/`;
  const initialResumeHref = signInJourney({
    at: isRootRequest
      ? `${appBasePath}/`
      : `${requestPathname}${requestUrl.search}${requestUrl.hash}`,
    continuation: isRootRequest ? null : requestUrl.searchParams.get("c"),
    legacyReturn: isRootRequest ? null : requestUrl.searchParams.get("return"),
    basePath: appBasePath,
    homePath: appHomePath,
  }).resumeHref;
  const destinationCopy = opts.signInDestinationCopy?.(
    signInDestinationPath(initialResumeHref, appBasePath),
  );
  const workspaceRuntime = isWorkspaceRuntime();
  const trackingApp =
    getAppConfig().app.slug?.trim() ||
    getAppConfig().app.template?.trim() ||
    getAppConfig().app.id?.trim() ||
    resolveBuiltInAuthMarketingSlug({
      ...(opts.requestHost ? { requestHost: opts.requestHost } : {}),
      ...(opts.requestPath ? { requestPath: opts.requestPath } : {}),
    }) ||
    "";
  const publicOAuthOrigin = getPublicOAuthOrigin();
  const workspaceGatewayReturnOrigin = getWorkspaceGatewayReturnOrigin();
  const googleAuthMode = resolveGoogleAuthMode(opts.googleAuthMode);
  const builderPreviewLocalDevEnabled = isBuilderPreviewLocalDevEnabled();
  const localeInitScript = getLocaleInitScript();
  const embeddedAuthInitScript = `(function() {
  try {
    var params = new URLSearchParams(window.location.search || "");
    if (params.get("embedded") === "1" || window.self !== window.top) {
      document.documentElement.setAttribute("data-agent-native-embedded", "1");
    }
  } catch (error) {
    void error;
  }
})();`;

  const marketing: AuthMarketingContent | undefined =
    opts.marketing === false
      ? undefined
      : (opts.marketing ??
        resolveBuiltInAuthMarketing({
          requestHost: opts.requestHost,
          requestPath: opts.requestPath,
        }));
  const hasMarketing = !!marketing && !simplifiedAuth;
  const marketingWasResolvedFromCatalog = opts.marketing === undefined;
  const configuredMarketingSlug = resolveBuiltInAuthMarketingSlugFromName(
    marketing?.appName,
  );
  const learnMoreSlug = marketing?.learnMoreUrl?.match(
    /^https:\/\/agent-native\.com\/apps\/([^/?#]+)/,
  )?.[1];
  const isFirstPartyMarketing =
    !!configuredMarketingSlug &&
    configuredMarketingSlug ===
      resolveBuiltInAuthMarketingSlugFromName(learnMoreSlug);
  const marketingSlug = marketingWasResolvedFromCatalog
    ? resolveBuiltInAuthMarketingSlug({
        requestHost: opts.requestHost,
        requestPath: opts.requestPath,
      })
    : isFirstPartyMarketing
      ? configuredMarketingSlug
      : undefined;
  const marketingPresentation =
    marketingWasResolvedFromCatalog || isFirstPartyMarketing
      ? resolveBuiltInAuthMarketingPresentation(marketing, {
          requestHost: opts.requestHost,
          requestPath: opts.requestPath,
        })
      : undefined;
  const localizedMarketingCopy: Record<string, AuthMarketingLocaleCopy> = {};
  if (marketingSlug) {
    for (const [locale, copyBySlug] of Object.entries(
      AUTH_MARKETING_LOCALE_COPY,
    )) {
      const copy = copyBySlug?.[marketingSlug];
      if (copy) localizedMarketingCopy[locale] = copy;
    }
  }
  const signupLocalModeNote =
    isAgentNativeHostedHost(opts.requestHost) &&
    marketing?.signupLocalModeNote?.command.trim()
      ? {
          text: marketing.signupLocalModeNote.text.trim(),
          command: marketing.signupLocalModeNote.command.trim(),
        }
      : undefined;
  const brandMarkSrc = withAppBasePath(
    "/agent-native-icon-dark.svg",
    appBasePath,
  );
  const brandMarkLightSrc = withAppBasePath(
    "/agent-native-icon-light.svg",
    appBasePath,
  );
  const socialImageUrl = withAgentNativeSocialImageCacheBuster(
    opts.requestOrigin
      ? `${opts.requestOrigin}${withAppBasePath(AGENT_NATIVE_SOCIAL_IMAGE_PATH, appBasePath)}`
      : withAppBasePath(AGENT_NATIVE_SOCIAL_IMAGE_PATH, appBasePath),
  );
  const isFirstPartySocial =
    isFirstPartyMarketing ||
    (marketingWasResolvedFromCatalog &&
      isAgentNativeHostedHost(opts.requestHost));
  const socialAppName =
    (isFirstPartySocial
      ? resolveBuiltInAuthMarketingByName(marketing?.appName)?.appName
      : undefined) ?? marketing?.appName;
  const socialSiteName = isFirstPartySocial ? "Agent-Native" : socialAppName;
  const socialImageAlt = marketingPresentation
    ? `${socialAppName}: ${marketingPresentation.headline.replace(/\s*\n\s*/g, " ")}`
    : AGENT_NATIVE_SOCIAL_IMAGE_ALT;
  const socialPageUrl = opts.requestOrigin
    ? `${opts.requestOrigin}${appBasePath || "/"}`
    : undefined;
  const t = (
    key: Exclude<keyof typeof EN_AUTH_COPY, "builderSignupCombinedPrefix">,
  ) => EN_AUTH_COPY[key];
  const hostedSignupLegalNotice: SignupLegalNoticeOptions | undefined =
    opts.signupLegalNotice === undefined &&
    isAgentNativeHostedHost(opts.requestHost)
      ? {
          termsUrl: AGENT_NATIVE_TERMS_URL,
          privacyUrl: AGENT_NATIVE_PRIVACY_URL,
        }
      : undefined;
  const signupLegalNotice =
    opts.signupLegalNotice === false
      ? undefined
      : (opts.signupLegalNotice ?? hostedSignupLegalNotice);
  const identitySsoRequestHost =
    opts.identitySsoRequestHost ?? opts.requestHost;
  const identitySsoRequestProtocol = opts.identitySsoRequestProtocol ?? "https";
  const googleViaIdentitySso =
    !opts.googleScopes?.length &&
    isNetlifyDeployPermalinkIdentitySsoClientRequest(
      identitySsoRequestHost,
      identitySsoRequestProtocol,
    );
  const identitySsoEnabled = isIdentitySsoAvailableForRequest({
    requestHost: identitySsoRequestHost,
    requestProtocol: identitySsoRequestProtocol,
  });
  const identitySsoAuto =
    identitySsoEnabled &&
    (isCanonicalIdentitySsoClientRequest(
      identitySsoRequestHost,
      identitySsoRequestProtocol,
    ) ||
      (!identitySsoRequestHost && isCanonicalIdentitySsoClientConfigured()));
  const authMarketingLocales: AuthPageProps["marketingLocales"] =
    Object.fromEntries(
      Object.entries(localizedMarketingCopy).map(([locale, copy]) => [
        locale,
        {
          appName: marketing?.appName ?? "",
          tagline: copy.tagline ?? marketing?.tagline ?? "",
          description: copy.description,
          features: copy.features ?? marketing?.features,
          authHeadline: copy.authHeadline ?? copy.tagline,
          authDescription: copy.authDescription ?? copy.description,
        },
      ]),
    );
  const authPageProps: AuthPageProps = {
    authMode,
    googleOnly,
    initialPrompt: simplifiedAuth,
    initialView: initialAuthView(opts, authMode, googleOnly),
    appBasePath,
    homePath: appHomePath,
    initialResumeHref,
    workspaceRuntime,
    trackingApp,
    defaultLocale: DEFAULT_LOCALE,
    localeStorageKey: LOCALE_STORAGE_KEY,
    locales: AUTH_LOCALE_COPY,
    localeMetadata: LOCALE_METADATA,
    localeOptions: SUPPORTED_LOCALES.map((locale) => ({
      value: locale,
      label: localeDisplayName(locale),
    })),
    marketing:
      hasMarketing && marketing
        ? {
            appName: marketing.appName,
            tagline: marketing.tagline,
            description: marketing.description,
            features: marketing.features,
            authHeadline:
              marketing.authHeadline ?? marketingPresentation?.headline,
            authDescription:
              marketing.authDescription ?? marketingPresentation?.description,
            learnMoreUrl:
              marketing.learnMoreUrl ??
              (marketingSlug
                ? `https://agent-native.com/apps/${marketingSlug}?utm_source=app&utm_medium=product&utm_content=onboarding-learn-more`
                : undefined),
          }
        : undefined,
    marketingLocales: authMarketingLocales,
    ...(destinationCopy ? { destinationCopy } : {}),
    brandMarkSrc,
    brandMarkLightSrc,
    githubUrl: "https://github.com/BuilderIO/agent-native",
    appName: hasMarketing ? marketing?.appName : undefined,
    showGoogle,
    showChatgpt,
    ...(chatgptClientId ? { chatgptClientId } : {}),
    organizationSsoEnabled: getAppConfig().access.sso.enabled,
    signupLegalNotice,
    signupLocalModeNote,
    docsAuthUrl: docsUrl("authentication", {
      hash: "local-development-sign-in",
    }),
    identitySsoEnabled,
    googleViaIdentitySso,
    identitySsoAuto,
    publicOAuthOrigin,
    workspaceGatewayReturnOrigin,
    googleAuthMode,
    builderPreviewLocalDevEnabled,
    builderSignupEnabled: opts.builderSignupEnabled === true,
    environmentBetaHosts: ENVIRONMENT_BETA_HOSTS,
    betaForceQueryParam: BETA_FORCE_QUERY_PARAM,
    betaForceSessionStorageKey: BETA_FORCE_SESSION_STORAGE_KEY,
    betaOptOutQueryParam: BETA_OPT_OUT_QUERY_PARAM,
    betaOptOutStorageKey: BETA_OPT_OUT_STORAGE_KEY,
    betaOptOutDurationMs: BETA_OPT_OUT_DURATION_MS,
    passwordMinLength: PASSWORD_MIN_LENGTH,
    passwordMaxLength: PASSWORD_MAX_LENGTH,
    passwordMaxCopy: `Choose a password with no more than ${PASSWORD_MAX_LENGTH} characters.`,
  };
  const authPageData = serializeAuthPageData(authPageProps);

  const marketingStyles = hasMarketing
    ? `
  body.has-marketing {
    --b-hero-ocean-opacity: 0.32;
    padding: 0;
    position: relative;
    overflow-x: clip;
    color-scheme: dark;
  }
  .split { position: relative; z-index: 1; }
  .marketing-content { max-width: 480px; }
  .app-name { display: flex; align-items: center; }
  .app-name img.brand-mark {
    height: 2.21375rem;
    width: auto;
    display: block;
    flex-shrink: 0;
  }
  .marketing-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }
  .form-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
`
    : "";

  const authDocumentStyles = `\n
  @layer auth-reset {
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #0a0a0a;
    color: #e5e5e5;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    padding: 1rem;
  }
  .locale-picker {
    position: fixed;
    top: max(1rem, env(safe-area-inset-top));
    inset-inline-end: max(1rem, env(safe-area-inset-right));
    z-index: 40;
  }
  .locale-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    background: transparent;
    color: #e5e5e5;
    border: 0;
    cursor: pointer;
    outline: none;
  }
  .locale-trigger svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .locale-trigger:hover,
  .locale-trigger[aria-expanded="true"] {
    border-color: transparent;
    background: transparent;
  }
  .locale-trigger:focus {
    box-shadow: 0 0 0 3px rgba(255,255,255,0.08);
  }
  .locale-menu {
    position: absolute;
    top: calc(100% + 0.375rem);
    inset-inline-end: 0;
    min-width: 14rem;
    max-height: min(22rem, calc(100vh - 4rem));
    overflow-y: auto;
    padding: 0.25rem;
    background: rgba(20,20,20,0.94);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 10px;
    box-shadow: 0 18px 50px rgba(0,0,0,0.42);
    backdrop-filter: blur(14px);
  }
  .locale-menu[hidden] { display: none; }
  .locale-menu-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2rem;
    padding: 0.375rem 0.5rem;
    background: transparent;
    border: 0;
    border-radius: 7px;
    color: #a1a1aa;
    cursor: pointer;
    font: inherit;
    font-size: 0.8125rem;
    text-align: start;
  }
  .locale-menu-item:hover,
  .locale-menu-item:focus {
    background: rgba(255,255,255,0.07);
    color: #fff;
    outline: none;
  }
  .locale-menu-item[aria-checked="true"] {
    color: #fff;
    background: rgba(255,255,255,0.08);
  }
  .locale-menu-check {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1rem;
    color: #33C4FF;
    opacity: 0;
  }
  .locale-menu-item[aria-checked="true"] .locale-menu-check {
    opacity: 1;
  }
  /* guard:allow-raw-color - standalone auth HTML has no app theme token layer */
  .environment-switcher {
    position: fixed;
    left: max(0.75rem, env(safe-area-inset-left));
    bottom: max(0.75rem, env(safe-area-inset-bottom));
    z-index: 100;
  }
  .environment-switcher[hidden],
  .environment-popover[hidden] { display: none; }
  .environment-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 1.5rem;
    min-width: 0;
    padding: 0 0.5rem;
    background: #3a3a3a;
    color: #fff;
    border: 1px solid rgba(255,255,255,0.16);
    border-radius: 0.75rem;
    box-shadow: 0 2px 8px rgba(0,0,0,0.25);
    font: inherit;
    font-size: 0.6875rem;
    font-weight: 600;
    letter-spacing: 0.03125rem;
    line-height: 1;
    text-transform: uppercase;
    cursor: pointer;
  }
  .environment-badge:hover,
  .environment-badge[aria-expanded="true"] { background: #4a4a4a; }
  .environment-badge:focus-visible,
  .environment-production-link:focus-visible,
  .environment-hide-badge:focus-visible {
    outline: 2px solid #33c4ff;
    outline-offset: 2px;
  }
  .environment-popover {
    position: absolute;
    left: 0;
    bottom: calc(100% + 0.5rem);
    width: min(17.5rem, calc(100vw - 1.5rem));
    box-sizing: border-box;
    padding: 1.25rem;
    background: #141414;
    color: #fff;
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 0.75rem;
    box-shadow: 0 18px 50px rgba(0,0,0,0.42);
  }
  .environment-popover-title { margin-bottom: 0.25rem; font-size: 0.875rem; font-weight: 600; line-height: 1.25rem; }
  .environment-popover-copy { margin-bottom: 1rem; color: #888; font-size: 0.875rem; line-height: 1.25rem; }
  .environment-production-link {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 2rem;
    padding: 0.375rem 0.75rem;
    color: #e5e5e5;
    border: 1px solid rgba(255,255,255,0.16);
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    text-decoration: none;
  }
  .environment-production-link:hover { background: #242424; }
  .environment-hide-badge {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 2rem;
    margin-top: 0.5rem;
    margin-bottom: -0.5rem;
    padding: 0.375rem 0.75rem;
    color: inherit;
    opacity: 0.65;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .environment-hide-badge:hover { opacity: 1; }
  .card:not(.sign-in-form) {
    width: 100%;
    max-width: 400px;
    padding: 2rem;
    background: #141414;
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 12px;
  }
  h1 { font-size: 1.25rem; font-weight: 600; margin-bottom: 0.25rem; color: #fff; }
  .subtitle { font-size: 0.8125rem; color: #888; margin-bottom: 1.5rem; }
  .local-dev-available .subtitle { margin-bottom: 0.75rem; }
  :is(.tabs, .auth-tabs) {
    display: inline-flex;
    width: 100%;
    padding: 4px;
    margin-bottom: 1.5rem;
    background: rgba(255,255,255,0.06);
    border-radius: 8px;
  }
  :is(.tabs, .auth-tabs)[hidden] { display: none; }
  .tab {
    flex: 1;
    padding: 0.5rem 0.75rem;
    background: none;
    border: none;
    color: #888;
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    border-radius: 6px;
  }
  .tab.active {
    background: #3a3a3a;
    color: #fff;
    box-shadow: 0 1px 2px rgba(0,0,0,0.3);
  }
  .tab:hover:not(.active) { color: #bbb; }
  .form:not(.auth-fields) { display: none; }
  .form.active { display: block; }
  .card.verifying :is(.tabs, .auth-tabs),
  .card.verifying #google-btn,
  .card.verifying #chatgpt-btn,
  .card.verifying #google-err,
  .card.verifying #auth-divider,
  .card.verifying #identity-sso-entry,
  .card.verifying #upgrade-note {
    display: none;
  }
  /* guard:allow-raw-color — existing palette for standalone legacy auth markup */
  label:not(.field-label) { display: block; font-size: 0.8125rem; color: #888; margin-bottom: 0.375rem; }
  input:not(.input-control) {
    width: 100%;
    padding: 0.5rem 0.75rem;
    background: transparent;
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 6px;
    color: #e5e5e5;
    font-size: 0.875rem;
    outline: none;
    margin-bottom: 0.875rem;
  }
  /* guard:allow-raw-color — existing palette for standalone legacy auth markup */
  input:not(.input-control):focus { border-color: rgba(255,255,255,0.3); box-shadow: 0 0 0 1px rgba(255,255,255,0.1); }
  /* guard:allow-raw-color - standalone auth page: #555 measured 2.47:1 on the #141414 card; this is 6.6:1 */
  input:not(.input-control)::placeholder { color: #9a9997; }
  button[type="submit"]:not(.button), .btn-primary {
    width: 100%;
    margin-top: 0.25rem;
    padding: 0.5rem;
    background: #fff;
    color: #000;
    border: none;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
  }
  /* guard:allow-raw-color — existing palette for standalone legacy auth markup */
  button[type="submit"]:not(.button):hover, .btn-primary:hover { background: #e5e5e5; }
  button[type="submit"]:not(.button):disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-secondary {
    width: 100%;
    margin-top: 0.75rem;
    padding: 0.5rem;
    background: transparent;
    color: #888;
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 6px;
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .btn-secondary:hover { color: #bbb; border-color: rgba(255,255,255,0.2); }
  .local-dev-signin {
    margin: 0.75rem 0 0.25rem;
  }
  .btn-local-dev {
    margin-top: 0;
  }
  .btn-local-dev:disabled { opacity: 0.5; cursor: wait; }
  .local-dev-description {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    margin: 0.5rem 0 0;
    color: color-mix(in srgb, currentColor 50%, transparent);
    font-size: 0.6875rem;
    line-height: 1.45;
    text-align: center;
  }
  .local-dev-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    width: 1.5rem;
    height: 1.5rem;
    margin: -0.375rem;
    color: inherit;
    text-decoration: none;
  }
  .local-dev-help-glyph {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 0.625rem;
    height: 0.625rem;
    border: 1px solid currentColor;
    border-radius: 50%;
    font-size: 0.4375rem;
    font-weight: 600;
    line-height: 1;
  }
  .local-dev-help:hover { color: currentColor; }
  .local-dev-help:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }
  .local-dev-full-options {
    display: block;
    margin: 1rem 0 0;
    padding: 0;
    background: transparent;
    border: 0;
    color: color-mix(in srgb, currentColor 62%, transparent);
    font-size: 0.75rem;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .local-dev-full-options:hover { color: currentColor; }
  .local-dev-full-options[hidden] { display: none; }
  .full-auth-options { margin-top: 1rem; }
  .full-auth-options[hidden] { display: none; }
  .identity-sso-entry { margin: 1rem 0; }
  .btn-identity-sso {
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    text-decoration: none;
  }
  .identity-sso-hint {
    margin: 0.5rem 0 0;
    color: color-mix(in srgb, currentColor 50%, transparent);
    font-size: 0.75rem;
    line-height: 1.45;
    text-align: center;
  }
  html[data-agent-native-embedded="1"] #identity-sso-entry { display: none; }
  .sso-signin { margin-top: 0.75rem; }
  .legal-note {
    margin-top: 0.375rem;
    margin-bottom: 0.875rem;
    color: #666;
    font-size: 0.6875rem;
    line-height: 1.45;
    text-align: start;
  }
  .legal-note a {
    color: #777;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .legal-note a:hover { color: #aaa; }
  .signup-local-mode-note {
    margin-top: 0.75rem;
    padding: 0.625rem;
    color: #777;
    background: rgba(255,255,255,0.025);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    font-size: 0.6875rem;
    line-height: 1.45;
    text-align: left;
  }
  .signup-local-mode-note p {
    margin: 0 0 0.5rem;
  }
  .signup-local-mode-note code {
    display: block;
    overflow-x: auto;
    padding-bottom: 0.125rem;
    color: #b8b8b8;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
    font-size: 0.6875rem;
    line-height: 1.5;
    white-space: nowrap;
  }
  .signup-local-mode-note .copy-run-local {
    margin-top: 0.5rem;
  }
  .msg { margin-top: 0.75rem; font-size: 0.8125rem; display: none; }
  .msg.error { color: #f87171; }
  .msg.success { color: #33C4FF; }
  .msg.show { display: block; }
  .step-progress {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
    margin-bottom: 1.25rem;
  }
  .progress-step {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.375rem;
    color: #666;
    font-size: 0.6875rem;
    line-height: 1.2;
    text-align: center;
  }
  .progress-step::before {
    content: '';
    position: absolute;
    top: 11px;
    left: calc(-50% + 16px);
    width: calc(100% - 32px);
    height: 1px;
    background: rgba(255,255,255,0.1);
  }
  .progress-step:first-child::before { display: none; }
  .progress-step span {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.14);
    background: #151515;
    color: #777;
    font-size: 0.6875rem;
    font-weight: 600;
  }
  .progress-step strong { font-weight: 500; }
  .progress-step.complete,
  .progress-step.current { color: #e5e5e5; }
  .progress-step.complete span {
    background: rgba(0,181,255,0.16);
    border-color: rgba(0,181,255,0.55);
    color: #dff7ff;
  }
  .progress-step.current span {
    background: #fff;
    border-color: #fff;
    color: #000;
    box-shadow: 0 0 0 4px rgba(255,255,255,0.08);
  }
  .verification-panel {
    padding: 1rem;
    margin-bottom: 0.875rem;
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
  }
  .verification-kicker {
    margin-bottom: 0.5rem;
    color: #33C4FF;
    font-size: 0.75rem;
    font-weight: 500;
  }
  .verification-copy {
    color: #d4d4d8;
    font-size: 0.875rem;
    line-height: 1.55;
  }
  .verification-copy strong {
    color: #fff;
    font-weight: 600;
    word-break: break-word;
  }
  .verification-note {
    margin-top: 0.75rem;
    color: #71717a;
    font-size: 0.75rem;
    line-height: 1.45;
  }
  .inline-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: 0.75rem;
  }
  .link-button {
    padding: 0.25rem 0;
    background: none;
    border: none;
    color: #888;
    cursor: pointer;
    font-size: 0.75rem;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .auth-mode-link { text-decoration: none; }
  .link-button:hover { color: #bbb; }
  .link-button:disabled { cursor: wait; opacity: 0.5; }
  .magic-link-submit { display: block; }
  .magic-link-success { display: none; }
  .magic-link-success.is-visible { display: block; }
  .magic-link-success-copy {
    margin: 0;
    color: rgba(255,255,255,0.62); /* guard:allow-raw-color - standalone auth HTML has no app theme token layer */
    font-size: 0.875rem;
    line-height: 1.5;
  }
  .magic-link-success-copy strong {
    color: inherit;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .magic-link-back {
    margin-top: 1.5rem;
    text-decoration: none;
  }
  .btn-google.magic-link-secondary {
    background: transparent;
    color: inherit;
    border: 1px solid rgba(255,255,255,0.16); /* guard:allow-raw-color - standalone auth HTML has no app theme token layer */
  }
  .btn-google.magic-link-secondary:hover {
    background: rgba(255,255,255,0.05); /* guard:allow-raw-color - standalone auth HTML has no app theme token layer */
  }
  .card.magic-link-complete .subtitle,
  .card.magic-link-complete #google-signin,
  .card.magic-link-complete #chatgpt-signin,
  .card.magic-link-complete #auth-divider,
  .card.magic-link-complete #auth-tabs,
  .card.magic-link-complete #identity-sso-entry,
  .card.magic-link-complete #upgrade-note,
  .card.magic-link-complete .form {
    display: none;
  }
  .divider {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin: 1.25rem 0;
    font-size: 0.75rem;
    /* guard:allow-raw-color - #555 measured 2.47:1 here; this is 6.6:1 on the card */
    color: #9a9997;
  }
  .divider::before, .divider::after {
    content: '';
    flex: 1;
    height: 1px;
    background: rgba(255,255,255,0.08);
  }
  .upgrade-note {
    margin-bottom: 1rem;
    padding: 0.75rem;
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    background: rgba(255,255,255,0.03);
    font-size: 0.75rem;
    line-height: 1.5;
    color: #a1a1aa;
    display: none;
  }
  .upgrade-note.show { display: block; }
  .btn-google {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.625rem;
    padding: 0.5rem;
    background: #fff;
    color: #000;
    border: none;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
  }
  .btn-google:hover { background: #e5e5e5; }
  .btn-google:disabled { opacity: 0.5; cursor: wait; }
  .btn-google svg { width: 18px; height: 18px; flex-shrink: 0; }
  .animate-spin { animation: spin 0.75s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .animate-spin { animation: none; }
  }
  .social-signin-providers {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
  }
  .google-signin,
  .chatgpt-signin {
    position: relative;
    width: 100%;
  }
  .google-error { margin-top: 0.5rem; font-size: 0.8125rem; color: #f87171; display: none; }
  .google-error.show { display: block; }
  .google-debug {
    display: none;
    margin-top: 0.5rem;
    font-size: 0.6875rem;
    line-height: 1.45;
    color: #777;
    word-break: break-word;
  }
  .google-debug.show { display: block; }
  /* guard:allow-raw-color - standalone auth HTML has no app theme token layer */
  ${marketingStyles}
  body.simplified-auth { background: #141414; }
  body.simplified-auth .card:not(.sign-in-form) { border-color: transparent; box-shadow: none; }
`;
  const authPageLayoutStyles = `
  .auth-root { width: 100%; }
  .auth-fallback {
    display: flex;
    min-height: 100vh;
    flex-direction: column;
    justify-content: center;
    width: 100%;
    gap: 0.5rem;
    padding: 2rem;
    text-align: center;
  }
  .auth-fallback p { opacity: 0.65; font-size: 0.8125rem; }
  .auth-page {
    --auth-wave-bg: #0a0a0a; /* guard:allow-raw-color - standalone auth canvas base */
    --auth-wave-fg: #aeadac; /* guard:allow-raw-color - shared wave foreground */
    --b-bg-page: var(--auth-wave-bg);
    --b-hero-shader-fg: var(--auth-wave-fg);
    --b-hero-shader-brightness: 3;
    --b-hero-shader-opacity: 0.3;
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 100vh;
    min-height: 100svh;
  }
  .auth-page[data-auth-marketing="true"] {
    align-items: stretch;
    justify-content: flex-start;
  }
  .auth-page-content { position: relative; z-index: 1; width: 100%; }
  .auth-wave-background {
    position: fixed;
    inset: 0;
    transform: translateY(-15vh);
    z-index: 0;
    pointer-events: none;
  }
  .auth-centered {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
  }
  .auth-page [data-agent-native-consent-banner] {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
    max-width: 400px;
    margin-top: 1rem;
    padding: 1rem;
    background: color-mix(in srgb, currentColor 5%, var(--auth-wave-bg));
    border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
    border-radius: 12px;
    color: inherit;
    font-size: 0.875rem;
    line-height: 1.5;
    text-align: start;
  }
  .auth-marketing-home .form-panel > [data-agent-native-consent-banner] {
    width: min(27.5rem, 100%);
    max-width: 27.5rem;
    margin-bottom: 1.5rem;
  }
  .auth-page [data-agent-native-consent-banner] a {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .auth-page [data-agent-native-consent-banner] label {
    display: inline;
    margin: 0;
    color: inherit;
    font-size: inherit;
  }
  .auth-page [data-consent-settings] {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .auth-page [data-consent-settings] > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .auth-page [data-consent-actions] {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .auth-page [data-consent-actions] > button {
    flex: 1 1 0%;
    min-height: 2rem;
    padding: 0.375rem 0.75rem;
    background: transparent;
    border: 1px solid color-mix(in srgb, currentColor 22%, transparent);
    border-radius: 6px;
    color: inherit;
    font: inherit;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
  }
  .auth-page [data-consent-actions] > button:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  .auth-page [data-consent-actions] > [data-consent-manage] {
    border-color: transparent;
  }
  .auth-page [data-agent-native-consent-banner] [role="switch"] {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    width: 2rem;
    height: 1.15rem;
    padding: 1px;
    background: color-mix(in srgb, currentColor 22%, transparent);
    border: 0;
    border-radius: 999px;
    color: inherit;
    cursor: pointer;
  }
  .auth-page [data-agent-native-consent-banner] [role="switch"][aria-checked="true"] {
    background: currentColor;
  }
  .auth-page [data-agent-native-consent-banner] [role="switch"]:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  .auth-page [data-agent-native-consent-banner] [data-slot="switch-thumb"] {
    display: block;
    width: calc(1.15rem - 2px);
    height: calc(1.15rem - 2px);
    background: currentColor;
    border-radius: 999px;
    transition: transform 150ms;
  }
  .auth-page [data-agent-native-consent-banner] [role="switch"][aria-checked="true"] [data-slot="switch-thumb"] {
    background: var(--auth-wave-bg);
    transform: translateX(0.85rem);
  }
  [dir="rtl"] .auth-page [data-agent-native-consent-banner] [role="switch"][aria-checked="true"] [data-slot="switch-thumb"] {
    transform: translateX(-0.85rem);
  }
  .auth-page [data-agent-native-consent-banner] :is(a, button):focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }
  .auth-marketing-home { width: 100%; padding: 0; position: relative; overflow: clip; }
  .auth-marketing-shell { padding: 0; }
  .auth-marketing-home .auth-marketing-shell-with-top-right {
    position: relative;
    display: block;
    min-height: 100vh;
  }
  .auth-marketing-top-right {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    position: absolute;
    padding: 0;
    top: max(1rem, env(safe-area-inset-top));
    inset-inline-end: max(4rem, calc(env(safe-area-inset-right) + 3.5rem));
    z-index: 2;
  }
  .auth-marketing-learn-more { font-size: 0.8rem; }
  .auth-marketing-home .auth-marketing-layout {
    min-height: 100vh;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
  }
  .auth-marketing-home .split { width: 100%; max-width: none; margin: 0; }
  .auth-marketing-home .marketing-panel {
    grid-area: 1 / 1;
    max-width: none;
    min-width: 0;
    min-height: 100vh;
    padding: 0;
  }
  .auth-marketing-visual {
    position: relative;
    display: flex;
    min-height: 100vh;
    width: 100%;
    flex-direction: column;
    justify-content: stretch;
    overflow: hidden;
    padding: 3rem 3.5rem;
  }
  .auth-marketing-visual .marketing-content {
    position: relative;
    z-index: 1;
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    min-height: calc(100vh - 6rem);
  }
  .auth-marketing-visual .marketing-copy { margin-top: auto; }
  .auth-marketing-home .form-panel {
    grid-area: 1 / 2;
    justify-self: stretch;
    width: auto;
    max-width: none;
    min-width: 0;
    min-height: 100vh;
    padding: 2rem clamp(2rem, 6vw, 6rem);
    background: color-mix(in srgb, CanvasText 4%, Canvas);
    border-inline-start: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
  }
  .auth-marketing-home .form-panel > .card:not(.sign-in-form) { margin-block: auto; }
  @media not all and (min-width: 901px) {
    body.has-marketing {
      align-items: flex-start;
      justify-content: flex-start;
    }
    .auth-marketing-home .auth-marketing-top-right {
      top: max(1rem, env(safe-area-inset-top));
      inset-inline-start: auto;
      inset-inline-end: max(4rem, calc(env(safe-area-inset-right) + 3.5rem));
      transform: none;
    }
    .auth-marketing-home .auth-marketing-visual {
      min-height: min(62vh, 560px);
      padding: 4.25rem 1.5rem 2rem;
    }
    .auth-marketing-home .auth-marketing-visual .marketing-content {
      min-height: min(54vh, 470px);
    }
    .auth-marketing-home .form-panel {
      flex: none;
      width: 100%;
      min-height: auto;
      padding: 1.5rem 1.25rem;
      border-inline-start: 0;
    }
    .auth-marketing-home .auth-marketing-layout { min-height: auto; }
    .auth-marketing-home .auth-marketing-shell { display: block; }
    .auth-marketing-home .auth-marketing-shell-with-top-right { display: flex; }
  }
  /* guard:allow-raw-color - standalone authentication palette tokens */
  body.has-marketing {
    --auth-marketing-left-bg: #090909; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-right-bg: #141414; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-foreground: #faf9f5; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-muted: #9a9997; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-subtle: #858583; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-border: #2e2e2e; /* guard:allow-raw-color - authentication palette */
    --auth-marketing-badge-bg: #1b1b1b; /* guard:allow-raw-color - authentication palette */
  }
  body.has-marketing,
  .auth-marketing-home {
    font-family: "Geist", system-ui, sans-serif;
    font-synthesis: none;
  }
  .auth-marketing-home {
    background: transparent;
    color: var(--auth-marketing-foreground);
  }
  .auth-marketing-home .auth-marketing-top-right {
    top: 4.5rem;
    inset-inline-end: 5rem;
  }
  .auth-marketing-home .auth-marketing-learn-more {
    color: var(--auth-marketing-muted);
    font-family: "Geist Mono", ui-monospace, monospace;
    font-size: 1rem;
    font-weight: 400;
    line-height: 1.25;
  }
  .auth-marketing-home .auth-marketing-learn-more:hover,
  .auth-marketing-home .auth-marketing-learn-more-link {
    color: inherit;
  }
  .auth-marketing-home .auth-marketing-layout {
    border: 0;
  }
  .auth-marketing-home .marketing-panel {
    background: transparent;
  }
  .auth-marketing-home .auth-marketing-visual {
    min-height: 100vh;
    padding: 4.5rem 5rem 4rem;
    background: transparent;
  }
  .auth-marketing-home .auth-marketing-visual .marketing-content {
    min-height: calc(100vh - 8.5rem);
  }
  .auth-marketing-home .app-name {
    gap: 0.7rem;
    margin: 0;
    color: var(--auth-marketing-foreground);
    font: 600 1.8rem/1 "Geist", system-ui, sans-serif;
    letter-spacing: -0.04em;
  }
  .auth-marketing-home .app-name img.brand-mark {
    width: auto;
    height: 1.55rem;
    filter: grayscale(1) brightness(0) invert(1);
  }
  .auth-marketing-home .app-status-badge {
    display: inline-flex;
    align-items: center;
    min-height: 1.6rem;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    background: var(--auth-marketing-foreground);
    color: var(--auth-marketing-right-bg);
    font: 600 0.8rem/1 "Geist Mono", ui-monospace, monospace;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }
  .auth-marketing-home .marketing-copy {
    max-width: 50rem;
  }
  .auth-marketing-home .auth-marketing-headline {
    max-width: 52rem;
    margin: 0;
    color: var(--auth-marketing-foreground);
    font: 400 2.875rem/1.2 "Geist", system-ui, sans-serif;
    letter-spacing: -0.04em;
    white-space: pre-line;
  }
  .auth-marketing-home .auth-marketing-description {
    margin: 1.5rem 0 0;
    color: var(--auth-marketing-muted);
    font: 400 1.25rem/1.35 "Geist", system-ui, sans-serif;
  }
  .auth-marketing-home .auth-marketing-description-link {
    color: var(--auth-marketing-foreground);
    text-decoration: underline;
    text-underline-offset: 0.15em;
    white-space: nowrap;
  }
  .auth-marketing-home .auth-marketing-description-link:hover {
    color: var(--auth-marketing-foreground);
  }
  .auth-marketing-home .marketing-actions {
    margin-top: 3rem;
  }
  .auth-marketing-home .oss-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.125rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--auth-marketing-border);
    border-radius: 0.375rem;
    background: var(--auth-marketing-badge-bg);
    color: var(--auth-marketing-foreground);
    font: 600 0.875rem/1 "Geist Mono", ui-monospace, monospace;
    letter-spacing: 0.02em;
    text-decoration: none;
    text-transform: uppercase;
  }
  .auth-marketing-home .oss-badge:hover {
    border-color: var(--auth-marketing-muted);
  }
  .auth-marketing-home .form-panel {
    padding: 0 5rem;
    background: transparent;
    border-inline-start: 1px solid var(--auth-marketing-border);
    position: relative;
    z-index: 1;
    backdrop-filter: blur(10px);
  }
  .auth-marketing-home .form-panel > .card:not(.sign-in-form) {
    width: min(27.5rem, 100%);
    max-width: 27.5rem;
    padding: 0;
    background: transparent;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .auth-marketing-home .card h1 {
    margin-bottom: 0.75rem;
    color: var(--auth-marketing-foreground);
    font: 400 2.5rem/1.2 "Geist", system-ui, sans-serif;
    letter-spacing: -0.035em;
    text-align: center;
  }
  .auth-marketing-home .card .subtitle {
    margin-bottom: 3rem;
    color: var(--auth-marketing-muted);
    font: 400 1.125rem/1.35 "Geist", system-ui, sans-serif;
    text-align: center;
  }
  .auth-marketing-home .card .divider {
    color: var(--auth-marketing-muted);
    font: 400 1rem/1.35 "Geist", system-ui, sans-serif;
  }
  .auth-marketing-home .card .auth-mode-switch {
    margin-top: 0.75rem;
    font: 400 0.9375rem/1.35 "Geist", system-ui, sans-serif;
    text-align: start;
  }
  .auth-marketing-home .card .auth-mode-link,
  .auth-marketing-home .card .auth-mode-link:hover {
    color: var(--auth-marketing-muted);
    font: inherit;
    text-decoration: none;
  }
  .auth-marketing-home .card .legal-note {
    margin: 3.5rem 0 0;
    color: var(--auth-marketing-subtle);
    font: 400 0.8125rem/1.35 "Geist", system-ui, sans-serif;
    text-align: center;
  }
  .auth-marketing-home .card .legal-note a,
  .auth-marketing-home .card .legal-note a:hover {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 0.125rem;
  }
  body.has-marketing .locale-picker {
    top: auto;
    bottom: max(1.25rem, env(safe-area-inset-bottom));
    inset-inline-end: max(1.25rem, env(safe-area-inset-right));
  }
  body.has-marketing .locale-menu {
    top: auto;
    bottom: calc(100% + 0.375rem);
  }
  @media (prefers-color-scheme: light) {
    body.has-marketing {
      --auth-marketing-border: color-mix(in srgb, var(--auth-marketing-foreground) 18%, transparent);
    }
    .auth-marketing-home .auth-marketing-visual,
    .auth-marketing-home .marketing-panel,
    .auth-marketing-home .form-panel {
      background: transparent;
    }
    .auth-marketing-home .card input:not(.input-control) {
      color: var(--auth-marketing-foreground);
      border-color: var(--auth-marketing-border);
    }
    .auth-marketing-home .card input:not(.input-control):focus {
      border-color: color-mix(in srgb, var(--auth-marketing-foreground) 45%, transparent);
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--auth-marketing-foreground) 15%, transparent);
    }
    .auth-marketing-home .card input:not(.input-control)::placeholder {
      color: var(--auth-marketing-muted);
      opacity: 1;
    }
    .auth-marketing-home .card .btn-google,
    .auth-marketing-home .card .btn-primary,
    .auth-marketing-home .card button[type="submit"]:not(.button) {
      border: 1px solid var(--auth-marketing-border);
    }
  }
  @media not all and (min-width: 901px) {
    .auth-marketing-home {
      min-height: 100vh;
      min-height: 100svh;
    }
    .auth-marketing-home .auth-marketing-shell-with-top-right {
      flex-direction: column;
    }
    .auth-marketing-home .auth-marketing-top-right {
      display: none;
    }
    .auth-marketing-home .auth-marketing-layout {
      display: flex;
      flex-direction: column;
    }
    .auth-marketing-home .auth-marketing-visual {
      min-height: min(62vh, 560px);
      padding: 4.5rem 1.5rem 2rem;
    }
    .auth-marketing-home .auth-marketing-visual .marketing-content {
      min-height: min(54vh, 470px);
    }
    .auth-marketing-home .auth-marketing-headline {
      font-size: 2.25rem;
    }
    .auth-marketing-home .form-panel {
      order: 1;
      padding: max(1.5rem, env(safe-area-inset-top)) 1.25rem max(1.5rem, env(safe-area-inset-bottom));
      border-inline-start: 0;
    }
    .auth-marketing-home .marketing-panel { order: 2; min-height: 0; }
    .auth-marketing-home .card h1 {
      font-size: clamp(1.625rem, 6vw, 2rem);
      line-height: 1.15;
      margin-top: 1.875rem;
      margin-bottom: 0.5rem;
    }
    .auth-marketing-home .card .subtitle {
      margin-bottom: 1.5rem;
      font-size: 1rem;
      line-height: 1.4;
    }
    .auth-marketing-home .card .divider { margin: 1rem 0; }
    .auth-marketing-home .card .legal-note { margin-top: 1.5rem; }
    .auth-marketing-home .card input:not(.input-control),
    .auth-marketing-home .card button:not(.button) {
      min-height: 2.75rem;
    }
    body.has-marketing .locale-trigger {
      min-width: 2.75rem;
      min-height: 2.75rem;
    }
    .auth-marketing-home .card input:not(.input-control) { font-size: 1rem; }
  }
`;
  const authClientScriptPath = authClientAssetPath(appBasePath);
  const title =
    marketing && !simplifiedAuth
      ? `${marketing.appName} — ${EN_AUTH_COPY.pageTitleSignIn}`
      : EN_AUTH_COPY.pageTitleWelcome;
  const authPageMarkup = opts.renderSignInPage?.(authPageProps);
  const fallbackTitle = googleOnly
    ? t("pageTitleSignIn")
    : t("pageTitleWelcome");
  const fallbackDescription = googleOnly
    ? t("googleOnlySubtitle")
    : t("createAccountSubtitle");
  const pageMarkup =
    authPageMarkup ??
    `<main class="auth-fallback" aria-live="polite"><h1>${escapeHtml(fallbackTitle)}</h1><p>${escapeHtml(fallbackDescription)}</p></main>`;
  const fontLinks = hasMarketing
    ? '<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous"/><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600&family=Geist+Mono:wght@400;600&display=swap"/>'
    : "";
  const marketingMeta = hasMarketing
    ? [
        `<meta name="description" content="${escapeHtml(marketing!.tagline)}"/>`,
        '<meta property="og:type" content="website"/>',
        socialSiteName
          ? `<meta property="og:site_name" content="${escapeHtml(socialSiteName)}"/>`
          : "",
        socialPageUrl
          ? `<meta property="og:url" content="${escapeHtml(socialPageUrl)}"/>`
          : "",
        `<meta property="og:title" content="${escapeHtml(socialAppName ?? "")}"/>`,
        `<meta property="og:description" content="${escapeHtml(marketing!.tagline)}"/>`,
        `<meta property="og:image" content="${escapeHtml(socialImageUrl)}"/>`,
        `<meta property="og:image:secure_url" content="${escapeHtml(socialImageUrl)}"/>`,
        `<meta property="og:image:type" content="${AGENT_NATIVE_SOCIAL_IMAGE_TYPE}"/>`,
        `<meta property="og:image:width" content="${AGENT_NATIVE_SOCIAL_IMAGE_WIDTH}"/>`,
        `<meta property="og:image:height" content="${AGENT_NATIVE_SOCIAL_IMAGE_HEIGHT}"/>`,
        `<meta property="og:image:alt" content="${escapeHtml(socialImageAlt)}"/>`,
        '<meta name="twitter:card" content="summary_large_image"/>',
        `<meta name="twitter:image" content="${escapeHtml(socialImageUrl)}"/>`,
        `<meta name="twitter:image:alt" content="${escapeHtml(socialImageAlt)}"/>`,
      ].join("")
    : "";
  const bodyClass = simplifiedAuth
    ? "simplified-auth"
    : hasMarketing
      ? "has-marketing"
      : "";
  return `<!DOCTYPE html><html lang="${DEFAULT_LOCALE}" dir="ltr"><head><meta charset="UTF-8"/>${documentBuildIdMetaTag()}<script data-agent-native-locale-init="">${localeInitScript}</script><script data-agent-native-embedded-init="">${embeddedAuthInitScript}</script><meta name="viewport" content="width=device-width, initial-scale=1"/>${fontLinks}<title>${escapeHtml(title)}</title><link rel="icon" type="image/svg+xml" href="${escapeHtml(withAppBasePath("/favicon.svg", appBasePath))}"/><link rel="apple-touch-icon" href="${escapeHtml(withAppBasePath("/icon-180.svg", appBasePath))}"/>${marketingMeta}<style>${authDocumentStyles + authPageLayoutStyles}</style>${opts.authHeadHtml ?? ""}<script type="module" src="${escapeHtml(authClientScriptPath)}"></script></head><body${bodyClass ? ` class="${bodyClass}"` : ""}><div id="agent-native-auth-root" class="auth-root"${authPageMarkup === undefined ? ' data-agent-native-auth-fallback="true"' : ""}>${pageMarkup}</div><script type="application/json" id="agent-native-auth-data">${authPageData}</script></body></html>`;
}

const RESET_PASSWORD_STYLES = `
  /* guard:allow-raw-color - standalone reset page has no app theme token layer */
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0a0a0a; color: #e5e5e5; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 1rem; }
  .card { width: 100%; max-width: 400px; padding: 2rem; background: #141414; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; }
  h1 { font-size: 1.25rem; font-weight: 600; margin-bottom: 0.25rem; color: #fff; }
  .subtitle { font-size: 0.8125rem; color: #888; margin-bottom: 1.5rem; }
  label { display: block; font-size: 0.8125rem; color: #888; margin-bottom: 0.375rem; }
  input { width: 100%; padding: 0.5rem 0.75rem; background: transparent; border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; color: #e5e5e5; font-size: 0.875rem; outline: none; margin-bottom: 0.875rem; }
  input:focus { border-color: rgba(255,255,255,0.3); box-shadow: 0 0 0 1px rgba(255,255,255,0.1); }
  /* guard:allow-raw-color - standalone auth page: #555 measured 2.47:1 on the #141414 card; this is 6.6:1 */
  input::placeholder { color: #9a9997; }
  button[type="submit"] { width: 100%; margin-top: 0.25rem; padding: 0.5rem; background: #fff; color: #000; border: none; border-radius: 6px; font-size: 0.875rem; font-weight: 500; cursor: pointer; }
  button[type="submit"]:hover { background: #e5e5e5; }
  button[type="submit"]:disabled { opacity: 0.5; cursor: not-allowed; }
  .msg { margin-top: 0.75rem; font-size: 0.8125rem; display: none; }
  .msg.error { color: #f87171; }
  .msg.success { color: #33C4FF; }
  .msg.show { display: block; }
  .back { display: inline-block; margin-top: 1rem; font-size: 0.75rem; color: #888; text-decoration: none; }
  .back:hover { color: #bbb; }
`;

export function getResetPasswordHtml(
  requestPath?: string,
  renderResetPasswordPage?: (
    props: ResetPasswordPageProps,
  ) => string | undefined,
): string {
  const configuredAppBasePath = getAppBasePathFromViteEnv();
  const appBasePath =
    configuredAppBasePath || workspaceBasePathFromRequest(requestPath);
  const resetPageProps = {
    pageType: "reset-password" as const,
    appBasePath,
    passwordMinLength: PASSWORD_MIN_LENGTH,
    passwordMaxLength: PASSWORD_MAX_LENGTH,
  };
  const pageMarkup = renderResetPasswordPage?.(resetPageProps);
  const resetMarkup =
    pageMarkup ??
    '<main class="card"><h1>Reset password</h1><p class="subtitle">Reset your password</p></main>';
  return `<!DOCTYPE html><html lang="en" dir="ltr"><head><meta charset="UTF-8"/>${documentBuildIdMetaTag()}<meta name="viewport" content="width=device-width, initial-scale=1"/><title>Reset password</title><link rel="icon" type="image/svg+xml" href="${escapeHtml(withAppBasePath("/favicon.svg", appBasePath))}"/><link rel="apple-touch-icon" href="${escapeHtml(withAppBasePath("/icon-180.svg", appBasePath))}"/><style>${RESET_PASSWORD_STYLES}</style><script type="module" src="${escapeHtml(authClientAssetPath(appBasePath))}"></script></head><body><div id="agent-native-auth-root"${pageMarkup === undefined ? ' data-agent-native-auth-fallback="true"' : ""}>${resetMarkup}</div><script type="application/json" id="agent-native-auth-data">${serializeAuthPageData(resetPageProps)}</script></body></html>`;
}

// Read only by the server-rendered setup page, so it stays out of the auth
// copy every sign-in page ships to the browser.
const DEPLOY_SETTINGS_PAGE_COPY: Record<
  LocaleCode,
  { title: string; message: string; docsLink: string }
> = {
  "en-US": {
    title: "Finish setting up this deployment",
    message:
      "Missing or invalid environment variables: {keys}. Add them in your hosting provider's production environment variable settings, then redeploy.",
    docsLink: "Read the setup guide",
  },
  "zh-CN": {
    title: "完成此部署的设置",
    message:
      "缺少环境变量或环境变量无效：{keys}。请在托管平台的生产环境变量设置中添加它们，然后重新部署。",
    docsLink: "查看设置指南",
  },
  "zh-TW": {
    title: "完成此部署的設定",
    message:
      "缺少環境變數或環境變數無效：{keys}。請在託管平台的正式環境變數設定中新增它們，然後重新部署。",
    docsLink: "查看設定指南",
  },
  "es-ES": {
    title: "Termina de configurar este despliegue",
    message:
      "Faltan variables de entorno o no son válidas: {keys}. Agrégalas en la configuración de variables de entorno de producción de tu proveedor de hosting y vuelve a desplegar.",
    docsLink: "Ver la guía de configuración",
  },
  "fr-FR": {
    title: "Terminez la configuration de ce déploiement",
    message:
      "Variables d'environnement manquantes ou invalides : {keys}. Ajoutez-les dans les paramètres des variables d'environnement de production de votre hébergeur, puis redéployez.",
    docsLink: "Lire le guide de configuration",
  },
  "de-DE": {
    title: "Schließe die Einrichtung dieses Deployments ab",
    message:
      "Fehlende oder ungültige Umgebungsvariablen: {keys}. Füge sie in den Produktions-Umgebungsvariablen deines Hosting-Anbieters hinzu und stelle dann neu bereit.",
    docsLink: "Einrichtungsanleitung lesen",
  },
  "ja-JP": {
    title: "このデプロイのセットアップを完了してください",
    message:
      "環境変数が不足しているか無効です: {keys}。ホスティングプロバイダーの本番環境変数設定で追加してから、再デプロイしてください。",
    docsLink: "セットアップガイドを見る",
  },
  "ko-KR": {
    title: "이 배포의 설정을 완료하세요",
    message:
      "환경 변수가 없거나 유효하지 않습니다: {keys}. 호스팅 제공업체의 프로덕션 환경 변수 설정에 추가한 다음 다시 배포하세요.",
    docsLink: "설정 가이드 보기",
  },
  "pt-BR": {
    title: "Conclua a configuração desta implantação",
    message:
      "Variáveis de ambiente ausentes ou inválidas: {keys}. Adicione-as nas configurações de variáveis de ambiente de produção do seu provedor de hospedagem e faça um novo deploy.",
    docsLink: "Ver o guia de configuração",
  },
  "hi-IN": {
    title: "इस डिप्लॉयमेंट का सेटअप पूरा करें",
    message:
      "एनवायरनमेंट वेरिएबल मौजूद नहीं हैं या अमान्य हैं: {keys}. इन्हें अपने होस्टिंग प्रोवाइडर की प्रोडक्शन एनवायरनमेंट वेरिएबल सेटिंग्स में जोड़ें, फिर दोबारा डिप्लॉय करें।",
    docsLink: "सेटअप गाइड देखें",
  },
  "ar-SA": {
    title: "أكمل إعداد عملية النشر هذه",
    message:
      "متغيرات البيئة مفقودة أو غير صالحة: {keys}. أضفها في إعدادات متغيرات بيئة الإنتاج لدى مزود الاستضافة، ثم أعد النشر.",
    docsLink: "اقرأ دليل الإعداد",
  },
};

// One docs section covers DATABASE_URL, BETTER_AUTH_SECRET, and A2A_SECRET.
const DEPLOY_SETTINGS_DOCS_URL = docsUrl("deployment", {
  hash: "persistent-database",
});

// System colors follow the visitor's light or dark preference without a theme
// token layer, which this standalone page does not load.
const DEPLOY_SETTINGS_STYLES = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root { color-scheme: dark light; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: Canvas;
    color: CanvasText;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    min-height: 100svh;
    padding: 1rem;
  }
  .card {
    width: 100%;
    max-width: 28rem;
    padding: 2rem;
    background: color-mix(in srgb, CanvasText 4%, Canvas);
    border: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
    border-radius: 12px;
    text-align: start;
  }
  h1 {
    margin-bottom: 0.75rem;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .message {
    color: color-mix(in srgb, CanvasText 72%, transparent);
    font-size: 0.875rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .message code {
    padding: 0.0625rem 0.3125rem;
    border-radius: 4px;
    background: color-mix(in srgb, CanvasText 9%, transparent);
    color: CanvasText;
    font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace;
    font-size: 0.8125rem;
  }
  .docs-link {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-top: 1.25rem;
    color: CanvasText;
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
  }
  .docs-link:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .docs-link:focus-visible {
    outline: 2px solid color-mix(in srgb, CanvasText 50%, transparent);
    outline-offset: 2px;
    border-radius: 4px;
  }
  .docs-link svg { width: 0.875rem; height: 0.875rem; }
  [dir="rtl"] .docs-link svg { transform: scaleX(-1); }
`;

export interface DeploySettingsRequiredHtmlOptions {
  /** The env keys to name, from `getSignInBlockingSettingKeys()`. */
  keys: readonly string[];
  locale: LocaleCode;
  dir: "ltr" | "rtl";
  requestPath?: string;
}

/**
 * The page served in place of sign-in while the deploy is missing a setting
 * that accounts need. It has no form and no client script: nothing on it can
 * work until the setting is added and the app redeployed.
 */
export function getDeploySettingsRequiredHtml({
  keys,
  locale,
  dir,
  requestPath,
}: DeploySettingsRequiredHtmlOptions): string {
  const copy =
    DEPLOY_SETTINGS_PAGE_COPY[locale] ?? DEPLOY_SETTINGS_PAGE_COPY["en-US"]!;
  const appBasePath =
    getAppBasePathFromViteEnv() || workspaceBasePathFromRequest(requestPath);
  const [before = "", after = ""] = copy.message.split("{keys}");
  const keyList = keys
    .map((key) => `<code>${escapeHtml(key)}</code>`)
    .join(", ");
  const arrowIcon =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7l-10 10"/><path d="M8 7l9 0l0 9"/></svg>';
  return `<!DOCTYPE html><html lang="${escapeHtml(locale)}" dir="${dir}"><head><meta charset="UTF-8"/>${documentBuildIdMetaTag()}<meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex, nofollow"/><title>${escapeHtml(copy.title)}</title><link rel="icon" type="image/svg+xml" href="${escapeHtml(withAppBasePath("/favicon.svg", appBasePath))}"/><style>${DEPLOY_SETTINGS_STYLES}</style></head><body><main class="card" data-testid="deploy-settings-required"><h1>${escapeHtml(copy.title)}</h1><p class="message">${escapeHtml(before)}${keyList}${escapeHtml(after)}</p><a class="docs-link" href="${escapeHtml(DEPLOY_SETTINGS_DOCS_URL)}" target="_blank" rel="noreferrer">${escapeHtml(copy.docsLink)}${arrowIcon}</a></main></body></html>`;
}

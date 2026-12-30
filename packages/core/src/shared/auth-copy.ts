import {
  DEFAULT_LOCALE,
  resolveLocaleFromCandidates,
  type LocaleCode,
} from "../localization/shared.js";

export const AUTH_SIGNUP_VERIFIED_EMAIL_REQUIRED_CODE =
  "SIGNUP_VERIFIED_EMAIL_REQUIRED";
export const AUTH_SIGNUP_UNAVAILABLE_CODE = "SIGNUP_UNAVAILABLE";
export const AUTH_SIGNUP_INVITE_ONLY_CODE = "INVITE_ONLY";

/**
 * The deployment admits only a fixed set of email domains and the signer used
 * another one. Distinct from invite-only so the refusal can name the domains
 * the workspace does admit instead of a generic "couldn't create your account".
 */
export const AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE = "SIGNUP_DOMAIN_NOT_ALLOWED";

export function signupDomainNotAllowedMessage(
  allowedEmailDomains: readonly string[],
): string {
  const domains = allowedEmailDomains
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean)
    .map((domain) => `@${domain}`);
  if (domains.length === 0)
    return "We couldn't create your account right now. Please try again.";
  return `This workspace only admits ${domains.join(", ")} accounts. Sign in with one of those addresses.`;
}

export interface NativeAuthCopy {
  googleButton: string;
  chatgptButton: string;
  ssoButton: string;
  ssoEmailPlaceholder: string;
  ssoFailed: string;
  dividerOr: string;
  welcomeTitle: string;
  welcomeToApp: string;
  sharedAccountHeadline: string;
  welcomeSubtitle: string;
  emailLinkContinueTitle: string;
  emailLinkContinueMessage: string;
  emailLinkContinueAction: string;
  email: string;
  emailPlaceholder: string;
  builderSignupDisclosure: string;
  builderSignupNewAccountDisclosure: string;
  /** Joins the app's terms to Builder's in one sentence; English only. */
  builderSignupCombinedPrefix?: string;
  legalPrefix: string;
  legalTerms: string;
  legalConnector: string;
  legalPrivacy: string;
  legalSuffix: string;
  password: string;
  confirmPassword: string;
  enterPasswordPlaceholder: string;
  forgotPassword: string;
  sendMagicLink: string;
  magicLinkSent: string;
  magicLinkSentCopy: string;
  magicLinkFailed: string;
  signupVerifiedEmailRequired: string;
  signupInviteOnly: string;
  usePasswordInstead: string;
  backToMagicLink: string;
  signIn: string;
  back: string;
  close: string;
  sending: string;
  signingIn: string;
  invalidEmail: string;
  invalidLogin: string;
  failedToConnect: string;
  googleNeverFinished: string;
  checking: string;
  twoFactorTitle: string;
  twoFactorSubtitle: string;
  twoFactorCodeLabel: string;
  twoFactorCodePlaceholder: string;
  twoFactorVerify: string;
  twoFactorVerifying: string;
  twoFactorInvalid: string;
  twoFactorBack: string;
}

const TWO_FACTOR_COPY = {
  twoFactorTitle: "Two-step verification",
  twoFactorSubtitle: "Enter the six-digit code from your authenticator app.",
  twoFactorCodeLabel: "Authentication code",
  twoFactorCodePlaceholder: "000000",
  twoFactorVerify: "Verify code",
  twoFactorVerifying: "Verifying...",
  twoFactorInvalid: "That code is invalid or expired. Try again.",
  twoFactorBack: "Back to sign in",
} as const;

export const NATIVE_AUTH_COPY: Record<LocaleCode, NativeAuthCopy> = {
  "en-US": {
    ...TWO_FACTOR_COPY,
    googleButton: "Continue with Google",
    chatgptButton: "Continue with ChatGPT",
    ssoButton: "Continue with SSO",
    ssoEmailPlaceholder: "Work email",
    ssoFailed: "No SSO provider was found for that email.",
    dividerOr: "or",
    welcomeTitle: "Welcome",
    welcomeToApp: "Welcome to {appName}",
    sharedAccountHeadline: "One account for your Agent-Native apps.",
    welcomeSubtitle: "Sign in or create your account",
    emailLinkContinueTitle: "Confirm this email link",
    emailLinkContinueMessage:
      "Some email security checks open links automatically. Select Continue to use your one-time link and finish signing in or confirming your email.",
    emailLinkContinueAction: "Continue",
    email: "Email",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "You also create a Builder.io account and agree to Builder’s",
    builderSignupNewAccountDisclosure:
      "If you’re new, you also create a Builder.io account and agree to Builder’s",
    builderSignupCombinedPrefix: "and Builder.io’s",
    legalPrefix: "By signing up, you accept our",
    legalTerms: "Terms",
    legalConnector: "and",
    legalPrivacy: "Privacy Policy",
    legalSuffix: ".",
    password: "Password",
    confirmPassword: "Confirm password",
    enterPasswordPlaceholder: "Enter password",
    forgotPassword: "Forgot password?",
    sendMagicLink: "Continue with email",
    magicLinkSent: "Check your email",
    magicLinkSentCopy: "We sent a secure sign-in link to",
    magicLinkFailed:
      "We couldn't send a sign-in link. Check your email and try again.",
    signupVerifiedEmailRequired:
      "This workspace requires a verified email address. Ask your administrator how to sign in.",
    signupInviteOnly:
      "This workspace is invite-only. Ask an administrator for an invitation.",
    usePasswordInstead: "Use a password instead",
    backToMagicLink: "Use a sign-in link instead",
    signIn: "Sign in",
    back: "Back",
    close: "Close",
    sending: "Sending...",
    signingIn: "Signing in…",
    invalidEmail: "Enter a valid email address, like you@example.com.",
    invalidLogin: "The email or password is incorrect.",
    failedToConnect: "We couldn't connect. Please try again.",
    googleNeverFinished:
      "Unable to sign in with Google right now. Please try again or use another sign-in method.",
    checking: "Checking...",
  },
  "zh-CN": {
    ...TWO_FACTOR_COPY,
    googleButton: "使用 Google 继续",
    chatgptButton: "使用 ChatGPT 继续",
    ssoButton: "使用 SSO 继续",
    ssoEmailPlaceholder: "工作邮箱",
    ssoFailed: "未找到该邮箱对应的 SSO 提供商。",
    dividerOr: "或",
    welcomeTitle: "欢迎",
    welcomeToApp: "欢迎使用 {appName}",
    sharedAccountHeadline: "一个账号即可使用你的所有 Agent-Native 应用。",
    welcomeSubtitle: "继续以登录或创建账户",
    emailLinkContinueTitle: "确认此电子邮件链接",
    emailLinkContinueMessage:
      "某些电子邮件安全检查会自动打开链接。选择“继续”以使用这一次性链接，完成登录或确认电子邮件。",
    emailLinkContinueAction: "继续",
    email: "电子邮箱",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure: "你还将创建 Builder.io 帐户，并同意 Builder 的",
    builderSignupNewAccountDisclosure:
      "如果你是新用户，你还将创建 Builder.io 帐户，并同意 Builder 的",
    legalPrefix: "注册即表示你接受我们的",
    legalTerms: "条款",
    legalConnector: "和",
    legalPrivacy: "隐私政策",
    legalSuffix: "。",
    password: "密码",
    confirmPassword: "确认密码",
    enterPasswordPlaceholder: "输入密码",
    forgotPassword: "忘记密码？",
    sendMagicLink: "使用邮箱继续",
    magicLinkSent: "检查你的邮箱",
    magicLinkSentCopy: "我们已向以下邮箱发送安全登录链接：",
    magicLinkFailed: "无法发送登录链接。",
    signupVerifiedEmailRequired:
      "此工作区要求使用已验证的电子邮箱地址。请向管理员咨询如何登录。",
    signupInviteOnly: "此工作区仅限受邀用户访问。请联系管理员获取邀请。",
    usePasswordInstead: "改用密码",
    backToMagicLink: "改用登录链接",
    signIn: "登录",
    back: "返回",
    close: "关闭",
    sending: "正在发送...",
    signingIn: "正在登录…",
    invalidEmail: "请输入有效邮箱地址，例如 you@example.com。",
    invalidLogin: "邮箱或密码无效",
    failedToConnect: "连接失败。请重试。",
    googleNeverFinished:
      "暂时无法使用 Google 登录。请重试，或使用其他登录方式。",
    checking: "正在检查...",
  },
  "zh-TW": {
    ...TWO_FACTOR_COPY,
    googleButton: "使用 Google 繼續",
    chatgptButton: "使用 ChatGPT 繼續",
    ssoButton: "使用 SSO 繼續",
    ssoEmailPlaceholder: "工作電子郵件",
    ssoFailed: "找不到該電子郵件對應的 SSO 提供者。",
    dividerOr: "或",
    welcomeTitle: "歡迎",
    welcomeToApp: "歡迎使用 {appName}",
    sharedAccountHeadline: "一個帳號即可使用你的所有 Agent-Native 應用程式。",
    welcomeSubtitle: "繼續以登入或建立帳戶",
    emailLinkContinueTitle: "確認此電子郵件連結",
    emailLinkContinueMessage:
      "部分電子郵件安全檢查會自動開啟連結。選擇「繼續」以使用這個一次性連結，完成登入或確認電子郵件。",
    emailLinkContinueAction: "繼續",
    email: "電子郵件",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure: "你也將建立 Builder.io 帳戶，並同意 Builder 的",
    builderSignupNewAccountDisclosure:
      "如果你是新使用者，你也將建立 Builder.io 帳戶，並同意 Builder 的",
    legalPrefix: "註冊即表示你接受我們的",
    legalTerms: "條款",
    legalConnector: "和",
    legalPrivacy: "隱私權政策",
    legalSuffix: "。",
    password: "密碼",
    confirmPassword: "確認密碼",
    enterPasswordPlaceholder: "輸入密碼",
    forgotPassword: "忘記密碼？",
    sendMagicLink: "使用電子郵件繼續",
    magicLinkSent: "檢查你的電子郵件",
    magicLinkSentCopy: "我們已向以下電子郵件寄送安全登入連結：",
    magicLinkFailed: "無法寄送登入連結。",
    signupVerifiedEmailRequired:
      "此工作區要求使用已驗證的電子郵件地址。請向管理員詢問如何登入。",
    signupInviteOnly: "此工作區僅限受邀使用者存取。請聯絡管理員取得邀請。",
    usePasswordInstead: "改用密碼",
    backToMagicLink: "改用登入連結",
    signIn: "登入",
    back: "返回",
    close: "關閉",
    sending: "正在寄送...",
    signingIn: "正在登入...",
    invalidEmail: "請輸入有效的電子郵件地址，例如 you@example.com。",
    invalidLogin: "電子郵件或密碼無效",
    failedToConnect: "連線失敗。請重試。",
    googleNeverFinished:
      "目前無法使用 Google 登入。請再試一次，或改用其他登入方式。",
    checking: "正在檢查...",
  },
  "es-ES": {
    ...TWO_FACTOR_COPY,
    googleButton: "Continuar con Google",
    chatgptButton: "Continuar con ChatGPT",
    ssoButton: "Continuar con SSO",
    ssoEmailPlaceholder: "Correo de trabajo",
    ssoFailed: "No se encontró un proveedor SSO para ese correo.",
    dividerOr: "o",
    welcomeTitle: "Bienvenido",
    welcomeToApp: "Bienvenido a {appName}",
    sharedAccountHeadline:
      "Una sola cuenta para tus aplicaciones de Agent-Native.",
    welcomeSubtitle: "Continúa para iniciar sesión o crear tu cuenta",
    emailLinkContinueTitle: "Confirma este enlace de correo",
    emailLinkContinueMessage:
      "Algunos controles de seguridad del correo abren enlaces automáticamente. Selecciona Continuar para usar este enlace de un solo uso y terminar de iniciar sesión o confirmar tu correo.",
    emailLinkContinueAction: "Continuar",
    email: "Email",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "También creas una cuenta de Builder.io y aceptas sus",
    builderSignupNewAccountDisclosure:
      "Si eres nuevo, también creas una cuenta de Builder.io y aceptas sus",
    legalPrefix: "Al registrarte, aceptas nuestros",
    legalTerms: "Términos",
    legalConnector: "y",
    legalPrivacy: "Política de privacidad",
    legalSuffix: ".",
    password: "Contraseña",
    confirmPassword: "Confirmar contraseña",
    enterPasswordPlaceholder: "Introduce la contraseña",
    forgotPassword: "¿Olvidaste tu contraseña?",
    sendMagicLink: "Continuar con email",
    magicLinkSent: "Revisa tu email",
    magicLinkSentCopy: "Enviamos un enlace seguro a",
    magicLinkFailed: "No se pudo enviar el enlace de inicio de sesión.",
    signupVerifiedEmailRequired:
      "Este espacio de trabajo requiere una dirección de correo verificada. Pregunta al administrador cómo iniciar sesión.",
    signupInviteOnly:
      "Este espacio de trabajo es solo por invitación. Pide una invitación a un administrador.",
    usePasswordInstead: "Usar una contraseña",
    backToMagicLink: "Usar un enlace de inicio de sesión",
    signIn: "Iniciar sesión",
    back: "Volver",
    close: "Cerrar",
    sending: "Enviando...",
    signingIn: "Iniciando sesión…",
    invalidEmail: "Introduce un email válido, como you@example.com.",
    invalidLogin: "Email o contraseña no válidos",
    failedToConnect: "No se pudo conectar. Inténtalo de nuevo.",
    googleNeverFinished:
      "No se pudo iniciar sesión con Google. Inténtalo de nuevo o usa otro método de inicio de sesión.",
    checking: "Comprobando...",
  },
  "fr-FR": {
    ...TWO_FACTOR_COPY,
    googleButton: "Continuer avec Google",
    chatgptButton: "Continuer avec ChatGPT",
    ssoButton: "Continuer avec SSO",
    ssoEmailPlaceholder: "E-mail professionnel",
    ssoFailed: "Aucun fournisseur SSO n'a été trouvé pour cet e-mail.",
    dividerOr: "ou",
    welcomeTitle: "Bienvenue",
    welcomeToApp: "Bienvenue sur {appName}",
    sharedAccountHeadline: "Un seul compte pour vos applications Agent-Native.",
    welcomeSubtitle: "Continuez pour vous connecter ou créer votre compte",
    emailLinkContinueTitle: "Confirmez ce lien d’e-mail",
    emailLinkContinueMessage:
      "Certains contrôles de sécurité des e-mails ouvrent les liens automatiquement. Sélectionnez Continuer pour utiliser ce lien à usage unique et terminer la connexion ou confirmer votre adresse e-mail.",
    emailLinkContinueAction: "Continuer",
    email: "E-mail",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "Vous créez aussi un compte Builder.io et acceptez ses",
    builderSignupNewAccountDisclosure:
      "Si vous êtes nouveau, vous créez aussi un compte Builder.io et acceptez ses",
    legalPrefix: "En vous inscrivant, vous acceptez nos",
    legalTerms: "Conditions",
    legalConnector: "et",
    legalPrivacy: "Politique de confidentialité",
    legalSuffix: ".",
    password: "Mot de passe",
    confirmPassword: "Confirmer le mot de passe",
    enterPasswordPlaceholder: "Saisir le mot de passe",
    forgotPassword: "Mot de passe oublié ?",
    sendMagicLink: "Continuer avec l’e-mail",
    magicLinkSent: "Vérifiez votre e-mail",
    magicLinkSentCopy: "Nous avons envoyé un lien sécurisé à",
    magicLinkFailed: "Impossible d'envoyer le lien de connexion.",
    signupVerifiedEmailRequired:
      "Cet espace de travail nécessite une adresse e-mail vérifiée. Demandez à votre administrateur comment vous connecter.",
    signupInviteOnly:
      "Cet espace de travail est accessible uniquement sur invitation. Demandez une invitation à un administrateur.",
    usePasswordInstead: "Utiliser un mot de passe",
    backToMagicLink: "Utiliser un lien de connexion",
    signIn: "Connexion",
    back: "Retour",
    close: "Fermer",
    sending: "Envoi...",
    signingIn: "Connexion…",
    invalidEmail: "Saisissez une adresse e-mail valide, comme you@example.com.",
    invalidLogin: "E-mail ou mot de passe invalide",
    failedToConnect: "Connexion impossible. Veuillez réessayer.",
    googleNeverFinished:
      "Impossible de vous connecter avec Google pour le moment. Réessayez ou utilisez une autre méthode de connexion.",
    checking: "Vérification...",
  },
  "de-DE": {
    ...TWO_FACTOR_COPY,
    googleButton: "Mit Google fortfahren",
    chatgptButton: "Mit ChatGPT fortfahren",
    ssoButton: "Mit SSO fortfahren",
    ssoEmailPlaceholder: "Arbeits-E-Mail",
    ssoFailed: "Für diese E-Mail wurde kein SSO-Anbieter gefunden.",
    dividerOr: "oder",
    welcomeTitle: "Willkommen",
    welcomeToApp: "Willkommen bei {appName}",
    sharedAccountHeadline: "Ein Konto für deine Agent-Native-Apps.",
    welcomeSubtitle:
      "Fahre fort, um dich anzumelden oder ein Konto zu erstellen",
    emailLinkContinueTitle: "Bestätige diesen E-Mail-Link",
    emailLinkContinueMessage:
      "Manche Sicherheitsprüfungen für E-Mails öffnen Links automatisch. Wähle „Weiter“, um diesen einmaligen Link zu verwenden und die Anmeldung oder E-Mail-Bestätigung abzuschließen.",
    emailLinkContinueAction: "Weiter",
    email: "E-Mail",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "Du erstellst auch ein Builder.io-Konto und akzeptierst Builders",
    builderSignupNewAccountDisclosure:
      "Wenn du neu bist, erstellst du auch ein Builder.io-Konto und akzeptierst Builders",
    legalPrefix: "Mit der Registrierung akzeptierst du unsere",
    legalTerms: "Bedingungen",
    legalConnector: "und",
    legalPrivacy: "Datenschutzrichtlinie",
    legalSuffix: ".",
    password: "Passwort",
    confirmPassword: "Passwort bestätigen",
    enterPasswordPlaceholder: "Passwort eingeben",
    forgotPassword: "Passwort vergessen?",
    sendMagicLink: "Mit E-Mail fortfahren",
    magicLinkSent: "Prüfe deine E-Mail",
    magicLinkSentCopy: "Wir haben einen sicheren Anmeldelink gesendet an",
    magicLinkFailed: "Anmeldelink konnte nicht gesendet werden.",
    signupVerifiedEmailRequired:
      "Für diesen Arbeitsbereich ist eine bestätigte E-Mail-Adresse erforderlich. Frage deinen Administrator, wie du dich anmelden kannst.",
    signupInviteOnly:
      "Dieser Arbeitsbereich ist nur auf Einladung zugänglich. Bitte einen Administrator um eine Einladung.",
    usePasswordInstead: "Stattdessen Passwort verwenden",
    backToMagicLink: "Stattdessen Anmeldelink verwenden",
    signIn: "Anmelden",
    back: "Zurück",
    close: "Schließen",
    sending: "Senden...",
    signingIn: "Anmeldung…",
    invalidEmail: "Gib eine gültige E-Mail-Adresse ein, z. B. you@example.com.",
    invalidLogin: "E-Mail oder Passwort ungültig",
    failedToConnect: "Verbindung fehlgeschlagen. Bitte erneut versuchen.",
    googleNeverFinished:
      "Die Anmeldung mit Google ist gerade nicht möglich. Bitte versuche es erneut oder nutze eine andere Anmeldemethode.",
    checking: "Prüfen...",
  },
  "ja-JP": {
    ...TWO_FACTOR_COPY,
    googleButton: "Google で続行",
    chatgptButton: "ChatGPT で続行",
    ssoButton: "SSO で続行",
    ssoEmailPlaceholder: "仕事用メールアドレス",
    ssoFailed:
      "このメールアドレスに対応する SSO プロバイダーが見つかりません。",
    dividerOr: "または",
    welcomeTitle: "ようこそ",
    welcomeToApp: "{appName}へようこそ",
    sharedAccountHeadline:
      "1 つのアカウントで Agent-Native のアプリを利用できます。",
    welcomeSubtitle: "続けてサインインするか、アカウントを作成します",
    emailLinkContinueTitle: "このメールリンクを確認",
    emailLinkContinueMessage:
      "メールのセキュリティチェックによってリンクが自動的に開かれることがあります。「続行」を選択して、この一度だけ使えるリンクでサインインまたはメールアドレスの確認を完了してください。",
    emailLinkContinueAction: "続行",
    email: "メール",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "Builder.io アカウントも作成し、Builder の以下に同意します:",
    builderSignupNewAccountDisclosure:
      "初めての場合は、Builder.io アカウントも作成し、Builder の以下に同意します:",
    legalPrefix: "登録すると、以下に同意したものとみなされます:",
    legalTerms: "利用規約",
    legalConnector: "および",
    legalPrivacy: "プライバシーポリシー",
    legalSuffix: "。",
    password: "パスワード",
    confirmPassword: "パスワードを確認",
    enterPasswordPlaceholder: "パスワードを入力",
    forgotPassword: "パスワードをお忘れですか？",
    sendMagicLink: "メールで続行",
    magicLinkSent: "メールを確認してください",
    magicLinkSentCopy: "安全なサインインリンクを送信しました：",
    magicLinkFailed: "サインインリンクを送信できませんでした。",
    signupVerifiedEmailRequired:
      "このワークスペースには確認済みのメールアドレスが必要です。ログイン方法は管理者にお問い合わせください。",
    signupInviteOnly:
      "このワークスペースは招待制です。管理者に招待を依頼してください。",
    usePasswordInstead: "パスワードを使用する",
    backToMagicLink: "サインインリンクを使用する",
    signIn: "サインイン",
    back: "戻る",
    close: "閉じる",
    sending: "送信中...",
    signingIn: "サインイン中…",
    invalidEmail:
      "you@example.com のような有効なメールアドレスを入力してください。",
    invalidLogin: "メールまたはパスワードが正しくありません",
    failedToConnect: "接続できませんでした。もう一度お試しください。",
    googleNeverFinished:
      "現在 Google でログインできません。もう一度お試しいただくか、別の方法でログインしてください。",
    checking: "確認中...",
  },
  "ko-KR": {
    ...TWO_FACTOR_COPY,
    googleButton: "Google로 계속",
    chatgptButton: "ChatGPT로 계속",
    ssoButton: "SSO로 계속",
    ssoEmailPlaceholder: "회사 이메일",
    ssoFailed: "해당 이메일에 대한 SSO 제공업체를 찾을 수 없습니다.",
    dividerOr: "또는",
    welcomeTitle: "환영합니다",
    welcomeToApp: "{appName}에 오신 것을 환영합니다",
    sharedAccountHeadline: "하나의 계정으로 Agent-Native 앱을 이용하세요.",
    welcomeSubtitle: "계속해서 로그인하거나 계정을 만드세요",
    emailLinkContinueTitle: "이 이메일 링크 확인",
    emailLinkContinueMessage:
      "일부 이메일 보안 검사는 링크를 자동으로 엽니다. 계속을 선택해 이 일회용 링크를 사용하고 로그인 또는 이메일 확인을 완료하세요.",
    emailLinkContinueAction: "계속",
    email: "이메일",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "Builder.io 계정도 생성하고 Builder의 다음 사항에 동의합니다:",
    builderSignupNewAccountDisclosure:
      "처음 이용하는 경우 Builder.io 계정도 생성하고 Builder의 다음 사항에 동의합니다:",
    legalPrefix: "가입하면 다음에 동의하게 됩니다:",
    legalTerms: "약관",
    legalConnector: "및",
    legalPrivacy: "개인정보 처리방침",
    legalSuffix: ".",
    password: "비밀번호",
    confirmPassword: "비밀번호 확인",
    enterPasswordPlaceholder: "비밀번호 입력",
    forgotPassword: "비밀번호를 잊으셨나요?",
    sendMagicLink: "이메일로 계속",
    magicLinkSent: "이메일을 확인하세요",
    magicLinkSentCopy: "안전한 로그인 링크를 보냈습니다:",
    magicLinkFailed: "로그인 링크를 보낼 수 없습니다.",
    signupVerifiedEmailRequired:
      "이 워크스페이스에는 인증된 이메일 주소가 필요합니다. 로그인 방법은 관리자에게 문의하세요.",
    signupInviteOnly:
      "이 워크스페이스는 초대받은 사용자만 이용할 수 있습니다. 관리자에게 초대를 요청하세요.",
    usePasswordInstead: "비밀번호 사용",
    backToMagicLink: "로그인 링크 사용",
    signIn: "로그인",
    back: "뒤로",
    close: "닫기",
    sending: "보내는 중...",
    signingIn: "로그인 중…",
    invalidEmail: "you@example.com 같은 올바른 이메일 주소를 입력하세요.",
    invalidLogin: "이메일 또는 비밀번호가 올바르지 않습니다",
    failedToConnect: "연결하지 못했습니다. 다시 시도하세요.",
    googleNeverFinished:
      "지금은 Google로 로그인할 수 없습니다. 다시 시도하거나 다른 로그인 방법을 이용해 주세요.",
    checking: "확인 중...",
  },
  "pt-BR": {
    ...TWO_FACTOR_COPY,
    googleButton: "Continuar com Google",
    chatgptButton: "Continuar com ChatGPT",
    ssoButton: "Continuar com SSO",
    ssoEmailPlaceholder: "E-mail de trabalho",
    ssoFailed: "Nenhum provedor SSO foi encontrado para esse e-mail.",
    dividerOr: "ou",
    welcomeTitle: "Bem-vindo",
    welcomeToApp: "Bem-vindo ao {appName}",
    sharedAccountHeadline: "Uma só conta para seus aplicativos Agent-Native.",
    welcomeSubtitle: "Continue para entrar ou criar sua conta",
    emailLinkContinueTitle: "Confirme este link de e-mail",
    emailLinkContinueMessage:
      "Algumas verificações de segurança de e-mail abrem links automaticamente. Selecione Continuar para usar este link de uso único e concluir o login ou confirmar seu e-mail.",
    emailLinkContinueAction: "Continuar",
    email: "Email",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "Você também cria uma conta Builder.io e aceita seus",
    builderSignupNewAccountDisclosure:
      "Se você for novo, também cria uma conta Builder.io e aceita seus",
    legalPrefix: "Ao se cadastrar, você aceita nossos",
    legalTerms: "Termos",
    legalConnector: "e",
    legalPrivacy: "Política de Privacidade",
    legalSuffix: ".",
    password: "Senha",
    confirmPassword: "Confirmar senha",
    enterPasswordPlaceholder: "Digite a senha",
    forgotPassword: "Esqueceu a senha?",
    sendMagicLink: "Continuar com email",
    magicLinkSent: "Confira seu email",
    magicLinkSentCopy: "Enviamos um link seguro para",
    magicLinkFailed: "Não foi possível enviar o link de acesso.",
    signupVerifiedEmailRequired:
      "Este espaço de trabalho exige um endereço de e-mail verificado. Pergunte ao administrador como entrar.",
    signupInviteOnly:
      "Este espaço de trabalho é somente para convidados. Peça um convite a um administrador.",
    usePasswordInstead: "Usar uma senha",
    backToMagicLink: "Usar um link de acesso",
    signIn: "Entrar",
    back: "Voltar",
    close: "Fechar",
    sending: "Enviando...",
    signingIn: "Entrando…",
    invalidEmail: "Digite um email válido, como you@example.com.",
    invalidLogin: "Email ou senha inválidos",
    failedToConnect: "Não foi possível conectar. Tente novamente.",
    googleNeverFinished:
      "Não foi possível entrar com o Google agora. Tente novamente ou use outra forma de entrar.",
    checking: "Verificando...",
  },
  "hi-IN": {
    ...TWO_FACTOR_COPY,
    googleButton: "Google के साथ जारी रखें",
    chatgptButton: "ChatGPT के साथ जारी रखें",
    ssoButton: "SSO के साथ जारी रखें",
    ssoEmailPlaceholder: "कार्य ईमेल",
    ssoFailed: "इस ईमेल के लिए कोई SSO प्रदाता नहीं मिला।",
    dividerOr: "या",
    welcomeTitle: "स्वागत है",
    welcomeToApp: "{appName} में आपका स्वागत है",
    sharedAccountHeadline: "आपके Agent-Native ऐप्स के लिए एक ही खाता।",
    welcomeSubtitle: "साइन इन करने या अपना खाता बनाने के लिए जारी रखें",
    emailLinkContinueTitle: "इस ईमेल लिंक की पुष्टि करें",
    emailLinkContinueMessage:
      "ईमेल की कुछ सुरक्षा जाँचें लिंक अपने आप खोलती हैं। इस एक बार इस्तेमाल होने वाले लिंक से साइन इन या ईमेल की पुष्टि पूरी करने के लिए जारी रखें चुनें।",
    emailLinkContinueAction: "जारी रखें",
    email: "ईमेल",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure:
      "आप Builder.io खाता भी बनाते हैं और Builder की निम्न नीतियों से सहमत हैं:",
    builderSignupNewAccountDisclosure:
      "यदि आप नए हैं, तो आप Builder.io खाता भी बनाते हैं और Builder की निम्न नीतियों से सहमत हैं:",
    legalPrefix: "साइन अप करके, आप हमारी",
    legalTerms: "शर्तें",
    legalConnector: "और",
    legalPrivacy: "गोपनीयता नीति",
    legalSuffix: "स्वीकार करते हैं।",
    password: "पासवर्ड",
    confirmPassword: "पासवर्ड की पुष्टि करें",
    enterPasswordPlaceholder: "पासवर्ड दर्ज करें",
    forgotPassword: "पासवर्ड भूल गए?",
    sendMagicLink: "ईमेल से जारी रखें",
    magicLinkSent: "अपना ईमेल देखें",
    magicLinkSentCopy: "हमने सुरक्षित साइन-इन लिंक यहां भेजा है:",
    magicLinkFailed: "साइन-इन लिंक नहीं भेजा जा सका।",
    signupVerifiedEmailRequired:
      "इस वर्कस्पेस के लिए पुष्टि किया हुआ ईमेल पता ज़रूरी है। साइन इन करने का तरीका अपने एडमिन से पूछें।",
    signupInviteOnly:
      "यह वर्कस्पेस केवल आमंत्रण से उपलब्ध है। आमंत्रण के लिए किसी व्यवस्थापक से संपर्क करें।",
    usePasswordInstead: "पासवर्ड का उपयोग करें",
    backToMagicLink: "साइन-इन लिंक का उपयोग करें",
    signIn: "साइन इन",
    back: "वापस",
    close: "बंद करें",
    sending: "भेजा जा रहा है...",
    signingIn: "साइन इन हो रहा है…",
    invalidEmail: "एक मान्य ईमेल पता दर्ज करें, जैसे you@example.com.",
    invalidLogin: "ईमेल या पासवर्ड अमान्य है",
    failedToConnect: "कनेक्ट नहीं हो सका। कृपया फिर कोशिश करें।",
    googleNeverFinished:
      "अभी Google से साइन इन नहीं हो सका। फिर से कोशिश करें या साइन इन का कोई दूसरा तरीका इस्तेमाल करें।",
    checking: "जांच हो रही है...",
  },
  "ar-SA": {
    ...TWO_FACTOR_COPY,
    googleButton: "المتابعة باستخدام Google",
    chatgptButton: "المتابعة باستخدام ChatGPT",
    ssoButton: "المتابعة باستخدام SSO",
    ssoEmailPlaceholder: "البريد الإلكتروني للعمل",
    ssoFailed: "لم يتم العثور على موفر SSO لهذا البريد الإلكتروني.",
    dividerOr: "أو",
    welcomeTitle: "مرحبًا",
    welcomeToApp: "مرحبًا بك في {appName}",
    sharedAccountHeadline: "حساب واحد لتطبيقات Agent-Native.",
    welcomeSubtitle: "تابع لتسجيل الدخول أو إنشاء حسابك",
    emailLinkContinueTitle: "أكّد رابط البريد الإلكتروني هذا",
    emailLinkContinueMessage:
      "قد تفتح بعض فحوصات أمان البريد الإلكتروني الروابط تلقائيًا. اختر متابعة لاستخدام هذا الرابط لمرة واحدة وإكمال تسجيل الدخول أو تأكيد بريدك الإلكتروني.",
    emailLinkContinueAction: "متابعة",
    email: "البريد الإلكتروني",
    emailPlaceholder: "you@example.com",
    builderSignupDisclosure: "تنشئ أيضًا حساب Builder.io وتوافق على",
    builderSignupNewAccountDisclosure:
      "إذا كنت مستخدمًا جديدًا، فإنك تنشئ أيضًا حساب Builder.io وتوافق على",
    legalPrefix: "بالتسجيل، فإنك توافق على",
    legalTerms: "الشروط",
    legalConnector: "و",
    legalPrivacy: "سياسة الخصوصية",
    legalSuffix: ".",
    password: "كلمة المرور",
    confirmPassword: "تأكيد كلمة المرور",
    enterPasswordPlaceholder: "أدخل كلمة المرور",
    forgotPassword: "هل نسيت كلمة المرور؟",
    sendMagicLink: "المتابعة باستخدام البريد الإلكتروني",
    magicLinkSent: "تحقق من بريدك الإلكتروني",
    magicLinkSentCopy: "أرسلنا رابط تسجيل دخول آمنًا إلى",
    magicLinkFailed: "تعذر إرسال رابط تسجيل الدخول.",
    signupVerifiedEmailRequired:
      "تتطلب مساحة العمل هذه عنوان بريد إلكتروني تم التحقق منه. اسأل المسؤول عن كيفية تسجيل الدخول.",
    signupInviteOnly:
      "مساحة العمل هذه متاحة بالدعوة فقط. اطلب دعوة من أحد المسؤولين.",
    usePasswordInstead: "استخدام كلمة مرور بدلًا من ذلك",
    backToMagicLink: "استخدام رابط تسجيل الدخول بدلًا من ذلك",
    signIn: "تسجيل الدخول",
    back: "رجوع",
    close: "إغلاق",
    sending: "جارٍ الإرسال...",
    signingIn: "جارٍ تسجيل الدخول…",
    invalidEmail: "أدخل بريدًا إلكترونيًا صالحًا، مثل you@example.com.",
    invalidLogin: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    failedToConnect: "تعذر الاتصال. حاول مرة أخرى.",
    googleNeverFinished:
      "تعذّر تسجيل الدخول باستخدام Google الآن. يُرجى المحاولة مرة أخرى أو استخدام طريقة أخرى لتسجيل الدخول.",
    checking: "جارٍ التحقق...",
  },
};

export function resolveNativeAuthCopy(locale: unknown): NativeAuthCopy {
  const resolvedLocale = resolveLocaleFromCandidates([locale]);
  return NATIVE_AUTH_COPY[resolvedLocale] ?? NATIVE_AUTH_COPY[DEFAULT_LOCALE];
}

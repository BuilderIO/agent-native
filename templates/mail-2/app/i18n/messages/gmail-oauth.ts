const oauthMessages = {
  "en-US": {
    unavailable: "Gmail sign-in isn’t set up for this deployment.",
    checkFailed: "Could not check Gmail sign-in. Try again.",
    popupBlocked: "Allow popups for this site and try again.",
  },
  "ar-SA": {
    unavailable: "لم يُعَدّ تسجيل الدخول إلى Gmail في هذا النشر.",
    checkFailed: "تعذّر التحقق من تسجيل الدخول إلى Gmail. حاول مرة أخرى.",
    popupBlocked: "اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مرة أخرى.",
  },
  "de-DE": {
    unavailable:
      "Die Gmail-Anmeldung ist für diese Bereitstellung nicht eingerichtet.",
    checkFailed:
      "Die Gmail-Anmeldung konnte nicht geprüft werden. Versuche es erneut.",
    popupBlocked: "Erlaube Pop-ups für diese Website und versuche es erneut.",
  },
  "es-ES": {
    unavailable:
      "El inicio de sesión en Gmail no está configurado en este entorno.",
    checkFailed:
      "No se pudo comprobar el inicio de sesión en Gmail. Inténtalo de nuevo.",
    popupBlocked:
      "Permite las ventanas emergentes para este sitio y vuelve a intentarlo.",
  },
  "fr-FR": {
    unavailable:
      "La connexion à Gmail n’est pas configurée pour ce déploiement.",
    checkFailed: "Impossible de vérifier la connexion à Gmail. Réessayez.",
    popupBlocked:
      "Autorisez les fenêtres contextuelles pour ce site, puis réessayez.",
  },
  "hi-IN": {
    unavailable: "इस डिप्लॉयमेंट के लिए Gmail साइन-इन सेट अप नहीं है।",
    checkFailed: "Gmail साइन-इन की जाँच नहीं हो सकी। फिर से कोशिश करें।",
    popupBlocked: "इस साइट के लिए पॉप-अप की अनुमति दें और फिर से कोशिश करें।",
  },
  "ja-JP": {
    unavailable: "この環境では Gmail へのログインが設定されていません。",
    checkFailed:
      "Gmail へのログインを確認できませんでした。もう一度お試しください。",
    popupBlocked:
      "このサイトのポップアップを許可して、もう一度お試しください。",
  },
  "ko-KR": {
    unavailable: "이 배포 환경에는 Gmail 로그인이 설정되어 있지 않습니다.",
    checkFailed: "Gmail 로그인 설정을 확인할 수 없습니다. 다시 시도해 주세요.",
    popupBlocked: "이 사이트의 팝업을 허용하고 다시 시도해 주세요.",
  },
  "pt-BR": {
    unavailable: "O login no Gmail não está configurado neste ambiente.",
    checkFailed:
      "Não foi possível verificar o login no Gmail. Tente novamente.",
    popupBlocked: "Permita pop-ups para este site e tente novamente.",
  },
  "zh-CN": {
    unavailable: "此部署尚未配置 Gmail 登录。",
    checkFailed: "无法检查 Gmail 登录设置。请重试。",
    popupBlocked: "请允许此网站打开弹出窗口，然后重试。",
  },
  "zh-TW": {
    unavailable: "此部署尚未設定 Gmail 登入。",
    checkFailed: "無法檢查 Gmail 登入設定。請再試一次。",
    popupBlocked: "請允許此網站顯示彈出式視窗，然後再試一次。",
  },
};

export type GmailOAuthNotice = keyof (typeof oauthMessages)["en-US"];

export function withGmailOAuthMessages<T extends { mail: object }>(
  messages: T,
  locale: keyof typeof oauthMessages,
) {
  return {
    ...messages,
    mail: { ...messages.mail, gmailOAuth: oauthMessages[locale] },
  };
}

import type { BuiltinLocaleCode } from "./shared.js";

export const ACTION_ERROR_MESSAGES: Record<
  BuiltinLocaleCode,
  {
    failed: string;
    loadFailed: string;
    retry: string;
    codes: Record<
      "builder_busy" | "builder_out_of_credits" | "builder_unreachable",
      string
    >;
  }
> = {
  "en-US": {
    failed: "Something went wrong. Try again.",
    loadFailed: "Couldn't load this content.",
    retry: "Retry",
    codes: {
      builder_busy:
        "Builder is busy with another change on this app. Try again in a moment.",
      builder_out_of_credits:
        "This app is out of Builder credits. Add credits, then try again.",
      builder_unreachable:
        "Builder couldn't be reached. Check your connection and try again.",
    },
  },
  "es-ES": {
    failed: "Algo salió mal. Inténtalo de nuevo.",
    loadFailed: "No se pudo cargar este contenido.",
    retry: "Reintentar",
    codes: {
      builder_busy:
        "Builder está ocupado con otro cambio en esta app. Inténtalo de nuevo en un momento.",
      builder_out_of_credits:
        "Esta app se quedó sin créditos de Builder. Añade créditos e inténtalo de nuevo.",
      builder_unreachable:
        "No se pudo conectar con Builder. Revisa tu conexión e inténtalo de nuevo.",
    },
  },
  "fr-FR": {
    failed: "Une erreur s’est produite. Réessayez.",
    loadFailed: "Impossible de charger ce contenu.",
    retry: "Réessayer",
    codes: {
      builder_busy:
        "Builder traite déjà une autre modification sur cette app. Réessayez dans un instant.",
      builder_out_of_credits:
        "Cette app n’a plus de crédits Builder. Ajoutez des crédits, puis réessayez.",
      builder_unreachable:
        "Impossible de joindre Builder. Vérifiez votre connexion et réessayez.",
    },
  },
  "de-DE": {
    failed: "Etwas ist schiefgelaufen. Versuche es erneut.",
    loadFailed: "Dieser Inhalt konnte nicht geladen werden.",
    retry: "Erneut versuchen",
    codes: {
      builder_busy:
        "Builder ist gerade mit einer anderen Änderung an dieser App beschäftigt. Versuche es gleich noch einmal.",
      builder_out_of_credits:
        "Für diese App sind keine Builder-Credits mehr übrig. Füge Credits hinzu und versuche es erneut.",
      builder_unreachable:
        "Builder ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.",
    },
  },
  "pt-BR": {
    failed: "Algo deu errado. Tente novamente.",
    loadFailed: "Não foi possível carregar este conteúdo.",
    retry: "Tentar novamente",
    codes: {
      builder_busy:
        "O Builder está ocupado com outra alteração neste app. Tente novamente em instantes.",
      builder_out_of_credits:
        "Este app ficou sem créditos do Builder. Adicione créditos e tente novamente.",
      builder_unreachable:
        "Não foi possível acessar o Builder. Verifique sua conexão e tente novamente.",
    },
  },
  "zh-CN": {
    failed: "出了点问题。请重试。",
    loadFailed: "无法加载此内容。",
    retry: "重试",
    codes: {
      builder_busy: "Builder 正在处理此应用的另一项更改。请稍后重试。",
      builder_out_of_credits: "此应用的 Builder 积分已用完。请补充积分后重试。",
      builder_unreachable: "无法连接 Builder。请检查网络连接后重试。",
    },
  },
  "zh-TW": {
    failed: "發生問題。請再試一次。",
    loadFailed: "無法載入此內容。",
    retry: "重試",
    codes: {
      builder_busy: "Builder 正在處理此應用程式的另一項變更。請稍後再試。",
      builder_out_of_credits:
        "此應用程式的 Builder 點數已用完。請補充點數後再試。",
      builder_unreachable: "無法連上 Builder。請檢查網路連線後再試一次。",
    },
  },
  "ja-JP": {
    failed: "問題が発生しました。もう一度お試しください。",
    loadFailed: "コンテンツを読み込めませんでした。",
    retry: "再試行",
    codes: {
      builder_busy:
        "Builder はこのアプリの別の変更を処理中です。少し待ってから再試行してください。",
      builder_out_of_credits:
        "このアプリの Builder クレジットがなくなりました。クレジットを追加してから再試行してください。",
      builder_unreachable:
        "Builder に接続できませんでした。接続を確認して再試行してください。",
    },
  },
  "ko-KR": {
    failed: "문제가 발생했습니다. 다시 시도해 주세요.",
    loadFailed: "콘텐츠를 불러올 수 없습니다.",
    retry: "다시 시도",
    codes: {
      builder_busy:
        "Builder가 이 앱의 다른 변경 사항을 처리 중입니다. 잠시 후 다시 시도해 주세요.",
      builder_out_of_credits:
        "이 앱의 Builder 크레딧이 모두 소진되었습니다. 크레딧을 추가한 후 다시 시도해 주세요.",
      builder_unreachable:
        "Builder에 연결할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.",
    },
  },
  "hi-IN": {
    failed: "कुछ गलत हो गया। फिर से कोशिश करें।",
    loadFailed: "यह सामग्री लोड नहीं हो सकी।",
    retry: "फिर से कोशिश करें",
    codes: {
      builder_busy:
        "Builder इस ऐप के किसी दूसरे बदलाव में व्यस्त है। थोड़ी देर बाद फिर से कोशिश करें।",
      builder_out_of_credits:
        "इस ऐप के Builder क्रेडिट खत्म हो गए हैं। क्रेडिट जोड़ें और फिर से कोशिश करें।",
      builder_unreachable:
        "Builder तक पहुँचा नहीं जा सका। अपना कनेक्शन जाँचें और फिर से कोशिश करें।",
    },
  },
  "ar-SA": {
    failed: "حدث خطأ ما. حاول مرة أخرى.",
    loadFailed: "تعذّر تحميل هذا المحتوى.",
    retry: "إعادة المحاولة",
    codes: {
      builder_busy:
        "Builder مشغول بتغيير آخر على هذا التطبيق. حاول مرة أخرى بعد قليل.",
      builder_out_of_credits:
        "نفدت أرصدة Builder لهذا التطبيق. أضف أرصدة ثم حاول مرة أخرى.",
      builder_unreachable:
        "تعذّر الوصول إلى Builder. تحقّق من اتصالك ثم حاول مرة أخرى.",
    },
  },
};

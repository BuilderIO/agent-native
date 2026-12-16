export interface SearchCopy {
  title: string;
  assistPrefix: string;
  assistSeparator: string;
  assistConjunction: string;
  examples: Readonly<Record<string, string>>;
}

const EN_US: SearchCopy = {
  title: "Tips",
  assistPrefix: "Search even faster with ",
  assistSeparator: ", ",
  assistConjunction: ", and ",
  examples: {
    "from:alex": "from Alex",
    "to:jamie": "to Jamie",
    '"launch plan"': 'contains "launch plan"',
    "has:attachment": "with attachments",
    "subject:plan": 'subject contains "plan"',
    "in:sent": "in Sent",
    "in:inbox": "in the Inbox",
    "-in:inbox": "not in the Inbox",
    "label:work": "in this label",
    "is:unread": "unread conversations",
    "is:starred": "starred conversations",
    "is:important": "important conversations",
    "before:2026/01/01": "before January 2026",
    "after:2026/01/01": "January 2026 or later",
    "older_than:3d": "more than 3 days ago",
    "newer_than:1m": "1 month ago or later",
  },
};

const DE_DE: SearchCopy = {
  title: "Tipps",
  assistPrefix: "Suche noch schneller mit ",
  assistSeparator: ", ",
  assistConjunction: " und ",
  examples: {
    "from:alex": "von Alex",
    "to:jamie": "an Jamie",
    '"launch plan"': "enthält „launch plan“",
    "has:attachment": "mit Anhängen",
    "subject:plan": "Betreff enthält „plan“",
    "in:sent": "in Gesendet",
    "in:inbox": "im Posteingang",
    "-in:inbox": "nicht im Posteingang",
    "label:work": "in diesem Label",
    "is:unread": "ungelesene Unterhaltungen",
    "is:starred": "markierte Unterhaltungen",
    "is:important": "wichtige Unterhaltungen",
    "before:2026/01/01": "vor Januar 2026",
    "after:2026/01/01": "Januar 2026 oder später",
    "older_than:3d": "älter als 3 Tage",
    "newer_than:1m": "vor einem Monat oder später",
  },
};

const ES_ES: SearchCopy = {
  title: "Consejos",
  assistPrefix: "Busca aún más rápido con ",
  assistSeparator: ", ",
  assistConjunction: " y ",
  examples: {
    "from:alex": "de Alex",
    "to:jamie": "para Jamie",
    '"launch plan"': 'contiene "launch plan"',
    "has:attachment": "con archivos adjuntos",
    "subject:plan": 'el asunto contiene "plan"',
    "in:sent": "en Enviados",
    "in:inbox": "en la Bandeja de entrada",
    "-in:inbox": "no está en la Bandeja de entrada",
    "label:work": "en esta etiqueta",
    "is:unread": "conversaciones no leídas",
    "is:starred": "conversaciones destacadas",
    "is:important": "conversaciones importantes",
    "before:2026/01/01": "antes de enero de 2026",
    "after:2026/01/01": "enero de 2026 o posterior",
    "older_than:3d": "hace más de 3 días",
    "newer_than:1m": "hace un mes o posterior",
  },
};

const FR_FR: SearchCopy = {
  title: "Astuces",
  assistPrefix: "Recherchez encore plus vite avec ",
  assistSeparator: ", ",
  assistConjunction: " et ",
  examples: {
    "from:alex": "de Alex",
    "to:jamie": "à Jamie",
    '"launch plan"': "contient « launch plan »",
    "has:attachment": "avec pièces jointes",
    "subject:plan": "l’objet contient « plan »",
    "in:sent": "dans Envoyés",
    "in:inbox": "dans la Boîte de réception",
    "-in:inbox": "pas dans la Boîte de réception",
    "label:work": "dans ce libellé",
    "is:unread": "conversations non lues",
    "is:starred": "conversations avec étoile",
    "is:important": "conversations importantes",
    "before:2026/01/01": "avant janvier 2026",
    "after:2026/01/01": "janvier 2026 ou après",
    "older_than:3d": "il y a plus de 3 jours",
    "newer_than:1m": "il y a un mois ou plus",
  },
};

const JA_JP: SearchCopy = {
  title: "ヒント",
  assistPrefix: "さらに速く検索するには ",
  assistSeparator: "、",
  assistConjunction: "、",
  examples: {
    "from:alex": "Alex から",
    "to:jamie": "Jamie へ",
    '"launch plan"': "「launch plan」を含む",
    "has:attachment": "添付ファイルあり",
    "subject:plan": "件名に「plan」を含む",
    "in:sent": "送信済み",
    "in:inbox": "受信トレイ",
    "-in:inbox": "受信トレイ以外",
    "label:work": "このラベル",
    "is:unread": "未読の会話",
    "is:starred": "スター付きの会話",
    "is:important": "重要な会話",
    "before:2026/01/01": "2026年1月より前",
    "after:2026/01/01": "2026年1月以降",
    "older_than:3d": "3日より前",
    "newer_than:1m": "1か月前以降",
  },
};

const KO_KR: SearchCopy = {
  title: "팁",
  assistPrefix: "더 빠르게 검색하려면 ",
  assistSeparator: ", ",
  assistConjunction: " 및 ",
  examples: {
    "from:alex": "Alex 님이 보냄",
    "to:jamie": "Jamie 님에게",
    '"launch plan"': '"launch plan" 포함',
    "has:attachment": "첨부 파일 포함",
    "subject:plan": '제목에 "plan" 포함',
    "in:sent": "보낸편지함",
    "in:inbox": "받은편지함",
    "-in:inbox": "받은편지함 제외",
    "label:work": "이 라벨",
    "is:unread": "읽지 않은 대화",
    "is:starred": "별표 표시된 대화",
    "is:important": "중요한 대화",
    "before:2026/01/01": "2026년 1월 이전",
    "after:2026/01/01": "2026년 1월 이후",
    "older_than:3d": "3일 이상 전",
    "newer_than:1m": "1개월 이후",
  },
};

const PT_BR: SearchCopy = {
  title: "Dicas",
  assistPrefix: "Pesquise ainda mais rápido com ",
  assistSeparator: ", ",
  assistConjunction: " e ",
  examples: {
    "from:alex": "de Alex",
    "to:jamie": "para Jamie",
    '"launch plan"': 'contém "launch plan"',
    "has:attachment": "com anexos",
    "subject:plan": 'o assunto contém "plan"',
    "in:sent": "em Enviados",
    "in:inbox": "na Caixa de entrada",
    "-in:inbox": "não está na Caixa de entrada",
    "label:work": "neste rótulo",
    "is:unread": "conversas não lidas",
    "is:starred": "conversas com estrela",
    "is:important": "conversas importantes",
    "before:2026/01/01": "antes de janeiro de 2026",
    "after:2026/01/01": "janeiro de 2026 ou depois",
    "older_than:3d": "mais de 3 dias atrás",
    "newer_than:1m": "há um mês ou mais",
  },
};

const HI_IN: SearchCopy = {
  title: "सुझाव",
  assistPrefix: "इससे भी तेज़ खोजें ",
  assistSeparator: ", ",
  assistConjunction: " और ",
  examples: {
    "from:alex": "Alex से",
    "to:jamie": "Jamie को",
    '"launch plan"': '"launch plan" शामिल है',
    "has:attachment": "अटैचमेंट के साथ",
    "subject:plan": 'विषय में "plan" शामिल है',
    "in:sent": "भेजे गए में",
    "in:inbox": "इनबॉक्स में",
    "-in:inbox": "इनबॉक्स में नहीं",
    "label:work": "इस लेबल में",
    "is:unread": "अपठित बातचीत",
    "is:starred": "तारांकित बातचीत",
    "is:important": "महत्वपूर्ण बातचीत",
    "before:2026/01/01": "जनवरी 2026 से पहले",
    "after:2026/01/01": "जनवरी 2026 या बाद में",
    "older_than:3d": "3 दिन से अधिक पहले",
    "newer_than:1m": "1 महीने पहले या बाद में",
  },
};

const AR_SA: SearchCopy = {
  title: "نصائح",
  assistPrefix: "ابحث بشكل أسرع باستخدام ",
  assistSeparator: "، ",
  assistConjunction: " و",
  examples: {
    "from:alex": "من Alex",
    "to:jamie": "إلى Jamie",
    '"launch plan"': 'يحتوي على "launch plan"',
    "has:attachment": "مع المرفقات",
    "subject:plan": 'الموضوع يحتوي على "plan"',
    "in:sent": "في المرسلة",
    "in:inbox": "في البريد الوارد",
    "-in:inbox": "ليس في البريد الوارد",
    "label:work": "في هذا التصنيف",
    "is:unread": "محادثات غير مقروءة",
    "is:starred": "محادثات مميزة بنجمة",
    "is:important": "محادثات مهمة",
    "before:2026/01/01": "قبل يناير 2026",
    "after:2026/01/01": "يناير 2026 أو بعد ذلك",
    "older_than:3d": "أكثر من 3 أيام مضت",
    "newer_than:1m": "منذ شهر أو أكثر",
  },
};

const ZH_CN: SearchCopy = {
  title: "提示",
  assistPrefix: "更快搜索，使用 ",
  assistSeparator: "，",
  assistConjunction: "、",
  examples: {
    "from:alex": "来自 Alex",
    "to:jamie": "发给 Jamie",
    '"launch plan"': '包含 "launch plan"',
    "has:attachment": "带有附件",
    "subject:plan": '主题包含 "plan"',
    "in:sent": "在已发送中",
    "in:inbox": "在收件箱中",
    "-in:inbox": "不在收件箱中",
    "label:work": "在此标签中",
    "is:unread": "未读会话",
    "is:starred": "已加星标会话",
    "is:important": "重要会话",
    "before:2026/01/01": "2026 年 1 月之前",
    "after:2026/01/01": "2026 年 1 月或之后",
    "older_than:3d": "超过 3 天前",
    "newer_than:1m": "1 个月前或之后",
  },
};

const ZH_TW: SearchCopy = {
  title: "提示",
  assistPrefix: "更快搜尋，使用 ",
  assistSeparator: "，",
  assistConjunction: "、",
  examples: {
    "from:alex": "來自 Alex",
    "to:jamie": "寄給 Jamie",
    '"launch plan"': '包含 "launch plan"',
    "has:attachment": "含有附件",
    "subject:plan": '主旨包含 "plan"',
    "in:sent": "在寄件備份中",
    "in:inbox": "在收件匣中",
    "-in:inbox": "不在收件匣中",
    "label:work": "在此標籤中",
    "is:unread": "未讀對話",
    "is:starred": "已加星號對話",
    "is:important": "重要對話",
    "before:2026/01/01": "2026 年 1 月之前",
    "after:2026/01/01": "2026 年 1 月或之後",
    "older_than:3d": "超過 3 天前",
    "newer_than:1m": "1 個月前或之後",
  },
};

const SEARCH_COPY: Record<string, SearchCopy> = {
  "en-US": EN_US,
  "de-DE": DE_DE,
  "es-ES": ES_ES,
  "fr-FR": FR_FR,
  "ja-JP": JA_JP,
  "ko-KR": KO_KR,
  "pt-BR": PT_BR,
  "hi-IN": HI_IN,
  "ar-SA": AR_SA,
  "zh-CN": ZH_CN,
  "zh-TW": ZH_TW,
};

export function searchCopyFor(locale: string): SearchCopy {
  return SEARCH_COPY[locale] ?? EN_US;
}

export function localizeSearchExamples<
  T extends { query: string; meaning: string },
>(
  locale: string,
  examples: readonly T[],
): Array<{ query: string; meaning: string }> {
  const copy = searchCopyFor(locale);
  return examples.map((example) => ({
    query: example.query,
    meaning: copy.examples[example.query] ?? example.meaning,
  }));
}
